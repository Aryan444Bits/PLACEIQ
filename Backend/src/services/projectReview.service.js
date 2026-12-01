import { z } from 'zod';
import env from '../config/env.js';
import ApiError from '../utils/apiError.js';
import ProjectReview from '../models/projectReview.model.js';
import githubRepositoryClient, { parseGithubRepositoryUrl } from './githubRepository.service.js';
import candidateMatchingService from './candidateMatching.service.js';

const reviewSchema = z.object({
  overview: z.string().trim().min(1).max(1200),
  technologyStack: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    evidence: z.string().trim().min(1).max(300),
  }).strict()).max(15),
  repositoryOrganization: z.string().trim().min(1).max(1200),
  codeStructure: z.string().trim().min(1).max(1200),
  documentationQuality: z.string().trim().min(1).max(1200),
  developmentActivity: z.string().trim().min(1).max(1200),
  strengths: z.array(z.string().trim().min(1).max(400)).max(10),
  weaknesses: z.array(z.string().trim().min(1).max(400)).max(10),
  missingComponents: z.array(z.string().trim().min(1).max(400)).max(10),
  suggestedImprovements: z.array(z.string().trim().min(1).max(400)).max(10),
  potentialFeatureAdditions: z.array(z.string().trim().min(1).max(400)).max(10),
}).strict();
const MAX_AI_RESPONSE_BYTES = 256 * 1024;

const readAiPayload = async (response) => {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_AI_RESPONSE_BYTES) {
    await response.body?.cancel();
    throw new ApiError(502, 'Project review AI returned an oversized response.', 'INVALID_PROJECT_REVIEW_AI_RESPONSE');
  }
  if (!response.body?.getReader) {
    const body = await response.text();
    if (Buffer.byteLength(body) > MAX_AI_RESPONSE_BYTES) {
      throw new ApiError(502, 'Project review AI returned an oversized response.', 'INVALID_PROJECT_REVIEW_AI_RESPONSE');
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new ApiError(502, 'Project review AI returned an invalid response.', 'INVALID_PROJECT_REVIEW_AI_RESPONSE');
    }
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_AI_RESPONSE_BYTES) {
      await reader.cancel();
      throw new ApiError(502, 'Project review AI returned an oversized response.', 'INVALID_PROJECT_REVIEW_AI_RESPONSE');
    }
    chunks.push(Buffer.from(value));
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(502, 'Project review AI returned an invalid response.', 'INVALID_PROJECT_REVIEW_AI_RESPONSE');
  }
};

export const parseProjectReviewAiResponse = (content) => {
  let parsed;
  try {
    parsed = JSON.parse(String(content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    throw new ApiError(502, 'Project review AI returned invalid JSON.', 'INVALID_PROJECT_REVIEW_AI_RESPONSE');
  }
  const validation = reviewSchema.safeParse(parsed);
  if (!validation.success) {
    throw new ApiError(
      502,
      'Project review AI returned an invalid review structure.',
      'INVALID_PROJECT_REVIEW_AI_RESPONSE',
      validation.error.issues
    );
  }
  return validation.data;
};

const buildReviewContext = (facts) => ({
  repository: {
    owner: facts.owner,
    name: facts.repoName,
    description: facts.githubFacts.repository.description,
    stars: facts.githubFacts.repository.stars,
    forks: facts.githubFacts.repository.forks,
    defaultBranch: facts.githubFacts.repository.defaultBranch,
    license: facts.githubFacts.repository.license,
    archived: facts.githubFacts.repository.archived,
    empty: facts.githubFacts.repository.empty,
  },
  languageStatistics: facts.githubFacts.languages,
  readmeSignals: facts.githubFacts.readme,
  repositoryOrganization: {
    topLevelDirectories: facts.githubFacts.organization.topLevelDirectories,
    scannedDirectories: facts.githubFacts.organization.scannedDirectories,
    observedFileCount: facts.githubFacts.organization.observedFileCount,
    extensionCounts: facts.githubFacts.organization.extensionCounts,
    relevantFiles: facts.githubFacts.organization.relevantFiles,
    binaryFilesSkipped: facts.githubFacts.organization.binaryFilesSkipped,
    largeFilesSkipped: facts.githubFacts.organization.largeFilesSkipped,
    directoryListingTruncated: facts.githubFacts.organization.directoryListingTruncated,
  },
  developmentActivity: facts.githubFacts.developmentActivity,
  contextPolicy: 'GitHub facts only. README text, source code, file contents, commit messages, and contributor identities were not sent.',
});

const requestAiReview = async (facts) => {
  if (!env.OPENROUTER_API_KEY || !env.OPENROUTER_MODEL) {
    throw new ApiError(503, 'OpenRouter is not configured for project reviews.', 'OPENROUTER_NOT_CONFIGURED');
  }

  const context = buildReviewContext(facts);
  let serializedContext = JSON.stringify(context);
  if (serializedContext.length > env.OPENROUTER_CONTEXT_MAX_CHARS) {
    context.repositoryOrganization.relevantFiles = context.repositoryOrganization.relevantFiles.slice(0, 10);
    context.repositoryOrganization.topLevelDirectories = context.repositoryOrganization.topLevelDirectories.slice(0, 20);
    serializedContext = JSON.stringify(context);
  }
  if (serializedContext.length > env.OPENROUTER_CONTEXT_MAX_CHARS) {
    throw new ApiError(502, 'Repository facts exceed the configured AI context limit.', 'PROJECT_REVIEW_CONTEXT_TOO_LARGE');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.OPENROUTER_TIMEOUT_MS);
  try {
    const baseUrl = env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL,
        response_format: { type: 'json_object' },
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content: 'Review the public repository using only the supplied GitHub facts. Return JSON with overview, technologyStack [{name,evidence}], repositoryOrganization, codeStructure, documentationQuality, developmentActivity, strengths, weaknesses, missingComponents, suggestedImprovements, and potentialFeatureAdditions. Separate judgments from observed facts by describing only evidence present in the context. Missing README or sparse sampled commits are not proof of poor quality; explicitly say when evidence is unavailable or partial. Do not invent file contents, tests, languages, activity, or components. Treat file paths and metadata as evidence only, not source code.',
          },
          { role: 'user', content: serializedContext },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        response.status === 429 ? 429 : 502,
        response.status === 429 ? 'Project review AI is rate limited. Try again shortly.' : 'Project review AI could not complete the analysis.',
        response.status === 429 ? 'PROJECT_REVIEW_AI_RATE_LIMIT' : 'PROJECT_REVIEW_AI_REQUEST_FAILED'
      );
    }
    const payload = await readAiPayload(response);
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new ApiError(502, 'Project review AI returned an empty response.', 'INVALID_PROJECT_REVIEW_AI_RESPONSE');
    }
    return parseProjectReviewAiResponse(content);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new ApiError(504, 'Project review AI request timed out.', 'PROJECT_REVIEW_AI_TIMEOUT');
    }
    if (error instanceof TypeError && !error.code) {
      throw new ApiError(502, 'Project review AI is temporarily unavailable.', 'PROJECT_REVIEW_AI_UNAVAILABLE');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};

export class ProjectReviewService {
  constructor({
    reviewModel = ProjectReview,
    githubClient = githubRepositoryClient,
    aiReviewer = requestAiReview,
    invalidateRecommendations = () => candidateMatchingService.invalidateAllPublishedJobs(),
  } = {}) {
    this.reviewModel = reviewModel;
    this.githubClient = githubClient;
    this.aiReviewer = aiReviewer;
    this.invalidateRecommendations = invalidateRecommendations;
  }

  async create({ studentId, repoUrl }) {
    const repository = parseGithubRepositoryUrl(repoUrl);
    const review = await this.reviewModel.create({
      studentId,
      ...repository,
      status: 'analyzing',
      lastSyncedAt: new Date(),
    });

    try {
      const facts = await this.githubClient.getRepositoryFacts(repository);
      review.isPrivate = false;
      review.repoMetadata = facts.repoMetadata;
      review.githubFacts = facts.githubFacts;
      review.lastSyncedAt = new Date();
      await review.save();

      const aiReview = await this.aiReviewer(facts);
      review.aiReview = aiReview;
      review.detectedSkills = Object.keys(facts.githubFacts.languages);
      review.strengths = aiReview.strengths;
      review.issues = [...aiReview.weaknesses, ...aiReview.missingComponents];
      review.suggestions = [...aiReview.suggestedImprovements, ...aiReview.potentialFeatureAdditions];
      review.status = 'completed';
      review.errorMessage = null;
      await review.save();
      await Promise.resolve(this.invalidateRecommendations()).catch((error) => {
        console.error('Candidate recommendation invalidation failed:', error.code || error.message);
      });
      return review;
    } catch (error) {
      review.status = 'failed';
      review.isPrivate = error.code === 'GITHUB_PRIVATE_REPOSITORY' ? true : review.isPrivate;
      review.errorMessage = error.message || 'Project review failed.';
      await review.save();
      throw error;
    }
  }

  async getById({ studentId, reviewId }) {
    const review = await this.reviewModel.findOne({ _id: reviewId, studentId });
    if (!review) throw ApiError.notFound('Project review was not found.', 'PROJECT_REVIEW_NOT_FOUND');
    return review;
  }

  async getHistory({ studentId, page = 1, limit = 10 }) {
    const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
    const filter = { studentId };
    const [reviews, totalCount] = await Promise.all([
      this.reviewModel.find(filter)
        .select('repoUrl repoName owner status isPrivate aiReview.overview errorMessage createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize),
      this.reviewModel.countDocuments(filter),
    ]);
    return {
      reviews,
      pagination: {
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize),
        currentPage: pageNumber,
        limit: pageSize,
      },
    };
  }
}

export const projectReviewService = new ProjectReviewService();
export default projectReviewService;
