import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { validateCreateProjectReview } from '../src/validators/projectReview.validator.js';

describe('project review request validation', () => {
  test('accepts a repository URL and rejects client-controlled identity or credentials', () => {
    assert.equal(validateCreateProjectReview({ repoUrl: 'https://github.com/acme/demo' }).success, true);
    assert.equal(validateCreateProjectReview({
      repoUrl: 'https://github.com/acme/demo',
      studentId: 'other-student',
    }).success, false);
    assert.equal(validateCreateProjectReview({
      repoUrl: 'https://github.com/acme/demo',
      githubToken: 'client-token',
    }).success, false);
  });
});
