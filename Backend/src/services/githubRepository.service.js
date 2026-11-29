import env from '../config/env.js';
import ApiError from '../utils/apiError.js';

const GITHUB_API_BASE = 'https://api.github.com';
const MAX_API_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_README_BYTES = 128 * 1024;
const MAX_FILE_SIZE_BYTES = 256 * 1024;
const MAX_DIRECTORY_ITEMS = 100;
const MAX_SAMPLE_FILES = 40;
const SENSITIVE_FILE_PATTERN = /(^|\/)(\.env($|\.)|.*(?:secret|credential|private.?key|id_rsa).*)/i;
const BINARY_EXTENSIONS = new Set([
  '.7z', '.avif', '.bmp', '.class', '.dll', '.doc', '.docx', '.exe', '.gif', '.gz',
  '.ico', '.jpeg', '.jpg', '.pdf', '.png', '.ppt', '.pptx', '.psd', '.so', '.tar',
  '.tif', '.tiff', '.war', '.webp', '.woff', '.woff2', '.xls', '.xlsx', '.zip',
]);
const SOURCE_EXTENSIONS = new Set([
  '.c', '.cc', '.cpp', '.cs', '.dart', '.ex', '.exs', '.go', '.h', '.hpp', '.java',
  '.js', '.jsx', '.kt', '.php', '.py', '.rb', '.rs', '.scala', '.swift', '.ts',
  '.tsx', '.vue',
]);
const MANIFEST_NAMES = new Set([
  'cargo.toml', 'composer.json', 'go.mod', 'package.json', 'pom.xml', 'pyproject.toml',
  'requirements.txt', 'setup.py', 'build.gradle', 'build.gradle.kts', 'gemfile',
]);
const SOURCE_DIRECTORY_PRIORITY = [
  'src', 'app', 'backend', 'server', 'api', 'lib', 'packages', 'frontend', 'client',
  'test', 'tests', 'spec', 'specs', 'docs',
];
const README_SECTIONS = [
  ['installation', /\b(install|installation|setup|getting started)\b/i],
  ['usage', /\b(usage|quick start|examples?)\b/i],
  ['features', /\b(features?|capabilities)\b/i],
  ['testing', /\b(tests?|testing|quality)\b/i],
  ['contributing', /\b(contributing|development)\b/i],
  ['license', /\blicen[sc]e\b/i],
  ['architecture', /\b(architecture|structure|design)\b/i],
];

export const parseGithubRepositoryUrl = (value) => {
  if (typeof value !== 'string') {
    throw ApiError.badRequest('Provide a GitHub repository URL.', 'INVALID_GITHUB_REPOSITORY_URL');
  }
  const candidate = value.trim();
  const match = /^https:\/\/github\.com\/([a-z\d-]{1,39})\/([a-z\d._-]{1,100})(?:\.git)?\/?$/i.exec(candidate);
  if (!match || match[2] === '.' || match[2] === '..') {
    throw ApiError.badRequest(
      'Repository URL must be an HTTPS github.com/owner/repository URL without query parameters.',
      'INVALID_GITHUB_REPOSITORY_URL'
    );
  }
  const repoName = match[2].replace(/\.git$/i, '');
  if (!repoName || repoName === '.' || repoName === '..') {
    throw ApiError.badRequest('Repository name is invalid.', 'INVALID_GITHUB_REPOSITORY_URL');
  }
  return {
    owner: match[1],
    repoName,
    repoUrl: `https://github.com/${match[1]}/${repoName}`,
  };
};

const readLimitedJson = async (response, maximumBytes = MAX_API_RESPONSE_BYTES) => {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maximumBytes) {
    await response.body?.cancel();
    throw new ApiError(502, 'GitHub returned an oversized response.', 'GITHUB_RESPONSE_TOO_LARGE');
  }
  if (!response.body?.getReader) {
    const text = await response.text();
    if (Buffer.byteLength(text) > maximumBytes) {
      throw new ApiError(502, 'GitHub returned an oversized response.', 'GITHUB_RESPONSE_TOO_LARGE');
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError(502, 'GitHub returned an invalid API response.', 'GITHUB_INVALID_RESPONSE');
    }
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maximumBytes) {
      await reader.cancel();
      throw new ApiError(502, 'GitHub returned an oversized response.', 'GITHUB_RESPONSE_TOO_LARGE');
    }
    chunks.push(Buffer.from(value));
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(502, 'GitHub returned an invalid API response.', 'GITHUB_INVALID_RESPONSE');
  }
};

const extensionOf = (path) => {
  const name = path.split('/').pop() || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
};

const safeRepositoryEntry = (entry) => (
  entry
  && typeof entry.path === 'string'
  && typeof entry.name === 'string'
  && !SENSITIVE_FILE_PATTERN.test(entry.path)
);

const readmeFacts = (payload) => {
  if (!payload) {
    return { present: false, analyzedCharacters: 0, headingCount: 0, observedSections: [], truncated: false };
  }
  if (payload.size > MAX_README_BYTES || payload.encoding !== 'base64' || typeof payload.content !== 'string') {
    return { present: true, analyzedCharacters: 0, headingCount: 0, observedSections: [], truncated: true };
  }
  const content = Buffer.from(payload.content.replace(/\s/g, ''), 'base64')
    .toString('utf8')
    .slice(0, MAX_README_BYTES);
  const headings = content.match(/^#{1,6}\s+.+$/gm) || [];
  const observedSections = README_SECTIONS
    .filter(([, pattern]) => headings.some((heading) => pattern.test(heading)))
    .map(([name]) => name);
  return {
    present: true,
    analyzedCharacters: content.length,
    headingCount: headings.length,
    observedSections,
    truncated: payload.size > content.length,
  };
};

const directoryPriority = (entry) => {
  const index = SOURCE_DIRECTORY_PRIORITY.indexOf(entry.name.toLowerCase());
  return index < 0 ? SOURCE_DIRECTORY_PRIORITY.length : index;
};

const summarizeFiles = (entries) => {
  const files = entries.filter((entry) => entry.type === 'file' && safeRepositoryEntry(entry));
  const extensionCounts = {};
  let binaryFilesSkipped = 0;
  let largeFilesSkipped = 0;
  for (const file of files) {
    const extension = extensionOf(file.path);
    if (BINARY_EXTENSIONS.has(extension)) {
      binaryFilesSkipped += 1;
      continue;
    }
    if (Number(file.size) > MAX_FILE_SIZE_BYTES) {
      largeFilesSkipped += 1;
      continue;
    }
    if (extension) extensionCounts[extension] = (extensionCounts[extension] || 0) + 1;
  }

  const relevantFiles = files
    .filter((file) => !BINARY_EXTENSIONS.has(extensionOf(file.path)) && Number(file.size) <= MAX_FILE_SIZE_BYTES)
    .sort((left, right) => {
      const leftName = left.name.toLowerCase();
      const rightName = right.name.toLowerCase();
      const leftRank = MANIFEST_NAMES.has(leftName) ? 0 : SOURCE_EXTENSIONS.has(extensionOf(left.path)) ? 1 : 2;
      const rightRank = MANIFEST_NAMES.has(rightName) ? 0 : SOURCE_EXTENSIONS.has(extensionOf(right.path)) ? 1 : 2;
      return leftRank - rightRank || left.path.localeCompare(right.path);
    })
    .slice(0, MAX_SAMPLE_FILES)
    .map(({ path, size }) => ({ path, sizeBytes: Number(size) || 0, extension: extensionOf(path) || null }));

  return {
    observedFileCount: files.length,
    extensionCounts,
    relevantFiles,
    binaryFilesSkipped,
    largeFilesSkipped,
  };
};

export class GithubRepositoryClient {
  constructor({
    token = env.GITHUB_TOKEN,
    timeoutMs = env.GITHUB_API_TIMEOUT_MS,
    fetchImpl = globalThis.fetch,
  } = {}) {
    this.token = token;
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
  }

  async request(path, { allowNotFound = false, allowEmpty = false, maximumBytes = MAX_API_RESPONSE_BYTES } = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(`${GITHUB_API_BASE}${path}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'CareerSync-AI-Project-Review',
          ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        },
        signal: controller.signal,
      });
      if (response.status === 404 && allowNotFound) {
        await response.body?.cancel();
        return null;
      }
      if (response.status === 409 && allowEmpty) {
        await response.body?.cancel();
        return null;
      }
      if (!response.ok) {
        const remaining = response.headers.get('x-ratelimit-remaining');
        if (response.status === 429 || (response.status === 403 && (remaining === '0' || response.headers.has('retry-after')))) {
          throw new ApiError(429, 'GitHub API rate limit reached. Try again later.', 'GITHUB_RATE_LIMIT');
        }
        if (response.status === 404) {
          throw ApiError.notFound('Repository was not found or is private and inaccessible.', 'GITHUB_REPOSITORY_NOT_FOUND');
        }
        if (response.status === 401 || response.status === 403) {
          throw new ApiError(403, 'GitHub denied access to this repository.', 'GITHUB_ACCESS_DENIED');
        }
        throw new ApiError(502, 'GitHub API could not retrieve repository data.', 'GITHUB_API_REQUEST_FAILED');
      }
      return await readLimitedJson(response, maximumBytes);
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new ApiError(504, 'GitHub API request timed out.', 'GITHUB_API_TIMEOUT');
      }
      if (error instanceof TypeError && !error.code) {
        throw new ApiError(502, 'GitHub API is temporarily unavailable.', 'GITHUB_API_UNAVAILABLE');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  async getContents(owner, repoName, path, branch) {
    const pathPart = path
      ? `/${path.split('/').map(encodeURIComponent).join('/')}`
      : '';
    const url = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents${pathPart}?ref=${encodeURIComponent(branch)}`;
    try {
      const result = await this.request(url, { allowNotFound: true, allowEmpty: true });
      const entries = Array.isArray(result) ? result : [];
      return {
        entries: entries.slice(0, MAX_DIRECTORY_ITEMS),
        truncated: entries.length > MAX_DIRECTORY_ITEMS,
      };
    } catch (error) {
      if (error.code === 'GITHUB_RESPONSE_TOO_LARGE') return { entries: [], truncated: true };
      throw error;
    }
  }

  async getReadme(owner, repoName, branch) {
    try {
      return await this.request(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/readme?ref=${encodeURIComponent(branch)}`,
        { allowNotFound: true, maximumBytes: MAX_API_RESPONSE_BYTES }
      );
    } catch (error) {
      if (error.code === 'GITHUB_RESPONSE_TOO_LARGE') return { size: MAX_README_BYTES + 1 };
      throw error;
    }
  }

  async getRepositoryFacts(repository) {
    const { owner, repoName, repoUrl } = repository;
    const metadata = await this.request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`);
    if (metadata.private) {
      throw new ApiError(403, 'Private repositories are not supported for project review.', 'GITHUB_PRIVATE_REPOSITORY');
    }
    const branch = metadata.default_branch;
    const repositoryIsEmpty = !branch;
    const [readme, languages, rootResult, commits] = repositoryIsEmpty
      ? [null, {}, { entries: [], truncated: false }, []]
      : await Promise.all([
        this.getReadme(owner, repoName, branch),
        this.request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/languages`),
        this.getContents(owner, repoName, '', branch),
        this.request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/commits?per_page=10`, {
          allowNotFound: true,
          allowEmpty: true,
        }),
      ]);

    const rootEntries = rootResult.entries;
    const root = rootEntries.filter(safeRepositoryEntry);
    const sourceDirectories = root
      .filter((entry) => entry.type === 'dir')
      .sort((left, right) => directoryPriority(left) - directoryPriority(right) || left.name.localeCompare(right.name))
      .slice(0, 4);
    const childEntries = await Promise.all(
      sourceDirectories.map((directory) => this.getContents(owner, repoName, directory.path, branch))
    );
    const allEntries = [
      ...root,
      ...childEntries.flatMap(({ entries }) => entries),
    ].filter(safeRepositoryEntry);
    const organization = summarizeFiles(allEntries);
    const rootDirectories = root
      .filter((entry) => entry.type === 'dir')
      .map(({ name }) => name)
      .slice(0, 40);
    const sampledCommitDates = (Array.isArray(commits) ? commits : [])
      .map((item) => item.commit?.author?.date || item.commit?.committer?.date)
      .filter(Boolean)
      .sort();
    const languageEntries = Object.entries(languages || {})
      .filter(([name, bytes]) => name && Number.isFinite(bytes) && bytes >= 0)
      .sort((left, right) => right[1] - left[1]);
    const languageMap = Object.fromEntries(languageEntries);

    return {
      repoUrl,
      owner,
      repoName,
      repoMetadata: {
        stars: metadata.stargazers_count || 0,
        forks: metadata.forks_count || 0,
        primaryLanguage: metadata.language || languageEntries[0]?.[0] || null,
        languages: languageMap,
        totalCommits: null,
        recentCommitCount: sampledCommitDates.length,
        description: metadata.description || null,
        defaultBranch: branch || null,
        createdAt: metadata.created_at ? new Date(metadata.created_at) : null,
        pushedAt: metadata.pushed_at ? new Date(metadata.pushed_at) : null,
        license: metadata.license?.spdx_id || null,
        archived: Boolean(metadata.archived),
        sizeKb: Number(metadata.size) || 0,
      },
      githubFacts: {
        repository: {
          description: metadata.description || null,
          defaultBranch: branch || null,
          createdAt: metadata.created_at || null,
          updatedAt: metadata.updated_at || null,
          pushedAt: metadata.pushed_at || null,
          license: metadata.license?.spdx_id || null,
          archived: Boolean(metadata.archived),
          empty: repositoryIsEmpty,
          stars: metadata.stargazers_count || 0,
          forks: metadata.forks_count || 0,
        },
        languages: languageMap,
        readme: readmeFacts(readme),
        organization: {
          topLevelDirectories: rootDirectories,
          scannedDirectories: sourceDirectories.map(({ name }) => name),
          ...organization,
          directoryListingTruncated: rootResult.truncated
            || childEntries.some(({ truncated }) => truncated)
            || sourceDirectories.length < root.filter((entry) => entry.type === 'dir').length,
        },
        developmentActivity: {
          recentCommitSampleSize: sampledCommitDates.length,
          latestSampledCommitAt: sampledCommitDates[sampledCommitDates.length - 1] || null,
          earliestSampledCommitAt: sampledCommitDates[0] || null,
          commitListReachedSampleLimit: Array.isArray(commits) && commits.length === 10,
          totalCommitCount: null,
        },
        factsSource: 'GitHub REST API',
      },
    };
  }
}

export const githubRepositoryClient = new GithubRepositoryClient();
export default githubRepositoryClient;
