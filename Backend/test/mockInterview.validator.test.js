import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { validateCreateInterview } from '../src/validators/mockInterview.validator.js';

describe('mock interview configuration validation', () => {
  test('accepts a supported interview configuration', () => {
    const result = validateCreateInterview({
      targetRole: 'Backend Engineer',
      category: 'technical',
      durationMinutes: 30,
      difficulty: 'medium',
    });
    assert.equal(result.success, true);
  });

  test('rejects invalid duration and client-supplied identity', () => {
    const result = validateCreateInterview({
      targetRole: 'Backend Engineer',
      category: 'technical',
      durationMinutes: 7,
      difficulty: 'medium',
      studentId: 'attacker-controlled',
    });
    assert.equal(result.success, false);
  });
});
