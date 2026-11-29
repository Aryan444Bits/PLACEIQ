import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCreateRoadmap,
  validateRegenerateRoadmap,
  validateUpdateRoadmapTask,
} from '../src/validators/roadmap.validator.js';

describe('career roadmap request validation', () => {
  test('accepts supported generation options and rejects client identity fields', () => {
    assert.equal(validateCreateRoadmap({
      targetRole: 'Backend Engineer',
      learningGoals: ['Improve system design'],
      durationWeeks: 4,
      hoursPerWeek: 8,
    }).success, true);
    assert.equal(validateCreateRoadmap({ studentId: 'other-student' }).success, false);
  });

  test('only accepts valid task states and explicit reset flags', () => {
    assert.equal(validateUpdateRoadmapTask({ status: 'completed', notes: 'Done' }).success, true);
    assert.equal(validateUpdateRoadmapTask({ status: 'finished' }).success, false);
    assert.equal(validateRegenerateRoadmap({ resetCompleted: true }).success, true);
    assert.equal(validateRegenerateRoadmap({ resetCompleted: 'true' }).success, false);
  });
});
