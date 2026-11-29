import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GithubRepositoryClient,
  parseGithubRepositoryUrl,
} from '../src/services/githubRepository.service.js';

const jsonResponse = (value, status = 200, headers = {}) => new Response(
  status === 204 ? null : JSON.stringify(value),
  { status, headers }
);

const repositoryMetadata = (overrides = {}) => ({
  private: false,
  size: 40,
  default_branch: 'main',
  stargazers_count: 7,
  forks_count: 2,
  language: 'JavaScript',
  description: 'Public demo repository',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z',
  pushed_at: '2025-01-01T00:00:00Z',
  license: { spdx_id: 'MIT' },
  ...overrides,
});

describe('GitHub repository client', () => {
  test('accepts only canonical GitHub repository URLs', () => {
    assert.deepEqual(parseGithubRepositoryUrl(' https://github.com/acme/demo.git/ '), {
      owner: 'acme',
      repoName: 'demo',
      repoUrl: 'https://github.com/acme/demo',
    });
    for (const url of [
      'http://github.com/acme/demo',
      'https://github.com.evil.example/acme/demo',
      'https://github.com/acme/demo?tab=readme',
      'https://github.com/acme/demo/issues',
      'https://user:pass@github.com/acme/demo',
    ]) {
      assert.throws(() => parseGithubRepositoryUrl(url), (error) => error.code === 'INVALID_GITHUB_REPOSITORY_URL');
    }
  });

  test('collects bounded public facts without reading source or README text', async () => {
    const calls = [];
    const fetchImpl = async (url, options) => {
      calls.push({ url: String(url), options });
      if (url.endsWith('/repos/acme/demo')) return jsonResponse(repositoryMetadata());
      if (url.includes('/readme?')) return jsonResponse({}, 404);
      if (url.endsWith('/languages')) return jsonResponse({ JavaScript: 1200, HTML: 100 });
      if (url.includes('/commits?')) {
        return jsonResponse([{ commit: { author: { date: '2025-02-01T00:00:00Z' } } }]);
      }
      if (url.includes('/contents/src?')) {
        return jsonResponse([
          { type: 'file', name: 'index.js', path: 'src/index.js', size: 120 },
          { type: 'file', name: 'logo.png', path: 'src/logo.png', size: 300 },
          { type: 'file', name: '.env', path: 'src/.env', size: 20 },
        ]);
      }
      if (url.includes('/contents?')) {
        return jsonResponse([
          { type: 'dir', name: 'src', path: 'src' },
          { type: 'file', name: 'package.json', path: 'package.json', size: 80 },
        ]);
      }
      throw new Error(`Unexpected GitHub request: ${url}`);
    };
    const client = new GithubRepositoryClient({ token: 'test-token', fetchImpl });
    const result = await client.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/demo'));

    assert.equal(result.repoMetadata.stars, 7);
    assert.equal(result.githubFacts.readme.present, false);
    assert.deepEqual(result.githubFacts.languages, { JavaScript: 1200, HTML: 100 });
    assert.equal(result.githubFacts.organization.binaryFilesSkipped, 1);
    assert.equal(result.githubFacts.organization.relevantFiles.some(({ path }) => path.endsWith('.env')), false);
    assert.equal(result.githubFacts.developmentActivity.totalCommitCount, null);
    assert.equal(Object.prototype.hasOwnProperty.call(result.githubFacts.readme, 'content'), false);
    assert.equal(calls.every(({ url }) => url.startsWith('https://api.github.com/')), true);
    assert.equal(calls.every(({ options }) => options.headers.Authorization === 'Bearer test-token'), true);
  });

  test('extracts README structure signals but never includes its text in review facts', async () => {
    const readmeText = '# Demo\n\n## Installation\n\nInstall dependencies.\n\n## Usage\n\nRun the app.';
    const fetchImpl = async (url) => {
      if (url.endsWith('/repos/acme/docs')) return jsonResponse(repositoryMetadata());
      if (url.includes('/readme?')) {
        return jsonResponse({
          size: Buffer.byteLength(readmeText),
          encoding: 'base64',
          content: Buffer.from(readmeText).toString('base64'),
        });
      }
      if (url.endsWith('/languages')) return jsonResponse({ JavaScript: 100 });
      if (url.includes('/commits?')) return jsonResponse([]);
      if (url.includes('/contents?')) return jsonResponse([]);
      throw new Error(`Unexpected GitHub request: ${url}`);
    };
    const client = new GithubRepositoryClient({ fetchImpl });
    const result = await client.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/docs'));

    assert.equal(result.githubFacts.readme.present, true);
    assert.deepEqual(result.githubFacts.readme.observedSections, ['installation', 'usage']);
    assert.equal(Object.values(result.githubFacts).some((fact) => fact === readmeText), false);
  });

  test('handles empty repositories without treating missing README or commits as errors', async () => {
    let requestCount = 0;
    const client = new GithubRepositoryClient({
      fetchImpl: async () => {
        requestCount += 1;
        return jsonResponse(repositoryMetadata({ size: 0, default_branch: null }));
      },
    });
    const result = await client.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/empty'));

    assert.equal(requestCount, 1);
    assert.equal(result.githubFacts.repository.empty, true);
    assert.equal(result.githubFacts.readme.present, false);
    assert.equal(result.githubFacts.developmentActivity.recentCommitSampleSize, 0);
  });

  test('bounds large directory responses and reports incomplete repository sampling', async () => {
    const fetchImpl = async (url) => {
      if (url.endsWith('/repos/acme/large')) return jsonResponse(repositoryMetadata());
      if (url.includes('/readme?')) return jsonResponse({}, 404);
      if (url.endsWith('/languages')) return jsonResponse({ JavaScript: 100 });
      if (url.includes('/commits?')) return jsonResponse([]);
      if (url.includes('/contents?')) {
        return new Response('[]', { headers: { 'content-length': String(3 * 1024 * 1024) } });
      }
      throw new Error(`Unexpected GitHub request: ${url}`);
    };
    const client = new GithubRepositoryClient({ fetchImpl });
    const result = await client.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/large'));
    assert.equal(result.githubFacts.organization.directoryListingTruncated, true);
  });

  test('rejects private repositories and handles GitHub rate limits and timeouts', async () => {
    const privateClient = new GithubRepositoryClient({
      fetchImpl: async () => jsonResponse(repositoryMetadata({ private: true })),
    });
    await assert.rejects(
      privateClient.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/private')),
      (error) => error.code === 'GITHUB_PRIVATE_REPOSITORY'
    );

    const rateLimitedClient = new GithubRepositoryClient({
      fetchImpl: async () => jsonResponse({}, 403, { 'x-ratelimit-remaining': '0' }),
    });
    await assert.rejects(
      rateLimitedClient.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/limited')),
      (error) => error.statusCode === 429 && error.code === 'GITHUB_RATE_LIMIT'
    );

    const timeoutClient = new GithubRepositoryClient({
      fetchImpl: async () => {
        throw Object.assign(new Error('aborted'), { name: 'AbortError' });
      },
    });
    await assert.rejects(
      timeoutClient.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/slow')),
      (error) => error.statusCode === 504 && error.code === 'GITHUB_API_TIMEOUT'
    );

    const missingClient = new GithubRepositoryClient({
      fetchImpl: async () => jsonResponse({}, 404),
    });
    await assert.rejects(
      missingClient.getRepositoryFacts(parseGithubRepositoryUrl('https://github.com/acme/deleted')),
      (error) => error.statusCode === 404 && error.code === 'GITHUB_REPOSITORY_NOT_FOUND'
    );
  });
});
