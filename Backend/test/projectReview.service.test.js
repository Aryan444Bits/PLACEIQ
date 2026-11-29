import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ProjectReviewService,
  parseProjectReviewAiResponse,
} from '../src/services/projectReview.service.js';

const sampleAiReview = {
  overview: 'A small JavaScript application organized around a source directory.',
  technologyStack: [{ name: 'JavaScript', evidence: 'GitHub language statistics report JavaScript.' }],
  repositoryOrganization: 'The sampled source directory contains a JavaScript entry file.',
  codeStructure: 'Only file names and directory metadata were available for this review.',
  documentationQuality: 'No README was present; documentation quality cannot be determined.',
  developmentActivity: 'One recent commit was sampled; total repository history is unknown.',
  strengths: ['The repository contains a clear source directory.'],
  weaknesses: [],
  missingComponents: [],
  suggestedImprovements: ['Add a README if project setup guidance is needed.'],
  potentialFeatureAdditions: ['Add a configuration screen.'],
};

class FakeReviewModel {
  constructor() {
    this.items = [];
  }

  async create(values) {
    const review = {
      _id: `review-${this.items.length + 1}`,
      createdAt: new Date(),
      ...values,
      async save() {},
    };
    this.items.push(review);
    return review;
  }

  async findOne(filter) {
    return this.items.find((item) => item._id === filter._id && item.studentId === filter.studentId) || null;
  }

  find(filter) {
    const items = this.items.filter((item) => item.studentId === filter.studentId);
    return {
      select() { return this; },
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      then(resolve, reject) { return Promise.resolve(items).then(resolve, reject); },
    };
  }

  async countDocuments(filter) {
    return this.items.filter((item) => item.studentId === filter.studentId).length;
  }
}

describe('project review generation and privacy', () => {
  test('validates AI review JSON and rejects unexpected fields', () => {
    assert.deepEqual(parseProjectReviewAiResponse(JSON.stringify(sampleAiReview)), sampleAiReview);
    assert.throws(
      () => parseProjectReviewAiResponse(JSON.stringify({ ...sampleAiReview, rawSource: 'secret' })),
      (error) => error.code === 'INVALID_PROJECT_REVIEW_AI_RESPONSE'
    );
  });

  test('saves GitHub facts separately from AI judgments and scopes history to the student', async () => {
    const reviewModel = new FakeReviewModel();
    let aiInput;
    const facts = {
      owner: 'acme',
      repoName: 'demo',
      repoUrl: 'https://github.com/acme/demo',
      repoMetadata: { stars: 2, forks: 0, languages: { JavaScript: 40 } },
      githubFacts: {
        repository: { description: 'Demo', stars: 2, forks: 0 },
        languages: { JavaScript: 40 },
        readme: { present: false, headingCount: 0, observedSections: [], truncated: false },
        organization: { relevantFiles: [{ path: 'src/index.js', sizeBytes: 120 }] },
        developmentActivity: { recentCommitSampleSize: 1, totalCommitCount: null },
      },
    };
    const service = new ProjectReviewService({
      reviewModel,
      githubClient: { getRepositoryFacts: async () => facts },
      aiReviewer: async (context) => {
        aiInput = context;
        return sampleAiReview;
      },
    });

    const saved = await service.create({
      studentId: 'student-a',
      repoUrl: 'https://github.com/acme/demo',
    });
    const history = await service.getHistory({ studentId: 'student-a' });

    assert.equal(saved.status, 'completed');
    assert.deepEqual(saved.githubFacts, facts.githubFacts);
    assert.deepEqual(saved.aiReview, sampleAiReview);
    assert.equal(saved.githubFacts.content, undefined);
    assert.equal(aiInput.githubFacts, facts.githubFacts);
    assert.equal(history.pagination.totalCount, 1);
    await assert.rejects(
      service.getById({ studentId: 'student-b', reviewId: saved._id }),
      (error) => error.statusCode === 404
    );
  });

  test('records failed reviews when GitHub is inaccessible', async () => {
    const reviewModel = new FakeReviewModel();
    const service = new ProjectReviewService({
      reviewModel,
      githubClient: {
        getRepositoryFacts: async () => {
          throw Object.assign(new Error('Repository was not found or is private.'), {
            code: 'GITHUB_REPOSITORY_NOT_FOUND',
            statusCode: 404,
          });
        },
      },
      aiReviewer: async () => sampleAiReview,
    });
    await assert.rejects(
      service.create({ studentId: 'student-a', repoUrl: 'https://github.com/acme/missing' }),
      (error) => error.statusCode === 404
    );
    assert.equal(reviewModel.items[0].status, 'failed');
  });

  test('records private repository state without retrieving its contents', async () => {
    const reviewModel = new FakeReviewModel();
    const service = new ProjectReviewService({
      reviewModel,
      githubClient: {
        getRepositoryFacts: async () => {
          throw Object.assign(new Error('Private repositories are not supported.'), {
            code: 'GITHUB_PRIVATE_REPOSITORY',
            statusCode: 403,
          });
        },
      },
      aiReviewer: async () => sampleAiReview,
    });
    await assert.rejects(
      service.create({ studentId: 'student-a', repoUrl: 'https://github.com/acme/private' }),
      (error) => error.statusCode === 403
    );
    assert.equal(reviewModel.items[0].isPrivate, true);
    assert.equal(reviewModel.items[0].status, 'failed');
  });

  test('records OpenRouter failures without losing the retrieved GitHub facts', async () => {
    const reviewModel = new FakeReviewModel();
    const facts = {
      owner: 'acme',
      repoName: 'demo',
      repoUrl: 'https://github.com/acme/demo',
      repoMetadata: { stars: 0, forks: 0, languages: {} },
      githubFacts: { repository: { empty: true } },
    };
    const service = new ProjectReviewService({
      reviewModel,
      githubClient: { getRepositoryFacts: async () => facts },
      aiReviewer: async () => {
        throw Object.assign(new Error('OpenRouter is unavailable.'), { statusCode: 503 });
      },
    });
    await assert.rejects(
      service.create({ studentId: 'student-a', repoUrl: 'https://github.com/acme/demo' }),
      (error) => error.statusCode === 503
    );
    assert.equal(reviewModel.items[0].status, 'failed');
    assert.deepEqual(reviewModel.items[0].githubFacts, facts.githubFacts);
  });
});
