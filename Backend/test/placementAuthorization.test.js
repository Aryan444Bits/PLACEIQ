import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import User from '../src/models/user.model.js';
import StudentProfile from '../src/models/studentProfile.model.js';
import { generateToken } from '../src/utils/token.js';
import {
  placementDriveUpdateSchema,
  studentPlacementStatusSchema,
} from '../src/validators/recruitment.validator.js';
import { driveMatchesScope, scopeMatchesStudent, studentScopeFilter } from '../src/utils/placementScope.js';

const accounts = [
  { _id: '111111111111111111111111', role: 'student' },
  { _id: '222222222222222222222222', role: 'coordinator', coordinatorScopes: [] },
  { _id: '333333333333333333333333', role: 'recruiter' },
  { _id: '444444444444444444444444', role: 'admin' },
].map((account) => ({
  ...account,
  name: `${account.role} test account`,
  email: `${account.role}@example.test`,
  isActive: true,
  tokenVersion: 0,
  passwordChangedAt: null,
}));

const query = (value) => {
  const result = {
    populate() { return result; },
    select() { return result; },
    sort() { return result; },
    skip() { return result; },
    limit() { return result; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return result;
};

let server;
let baseUrl;
let originalFindById;
let originalFindOneAndUpdate;
let originalProfileFind;
let originalProfileCount;
let originalProfileFindOneAndUpdate;

before(async () => {
  originalFindById = User.findById;
  originalFindOneAndUpdate = User.findOneAndUpdate;
  originalProfileFind = StudentProfile.find;
  originalProfileCount = StudentProfile.countDocuments;
  originalProfileFindOneAndUpdate = StudentProfile.findOneAndUpdate;
  User.findById = async (id) => accounts.find((account) => account._id === String(id));
  User.findOneAndUpdate = () => query(null);
  StudentProfile.find = () => query([]);
  StudentProfile.countDocuments = async () => 0;
  StudentProfile.findOneAndUpdate = () => query(null);
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  User.findById = originalFindById;
  User.findOneAndUpdate = originalFindOneAndUpdate;
  StudentProfile.find = originalProfileFind;
  StudentProfile.countDocuments = originalProfileCount;
  StudentProfile.findOneAndUpdate = originalProfileFindOneAndUpdate;
  await new Promise((resolve) => server.close(resolve));
});

const requestAs = async (account, path, options = {}) => fetch(`${baseUrl}/api/v1${path}`, {
  ...options,
  headers: {
    Authorization: `Bearer ${generateToken(account)}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  },
});

describe('Recruitment and placement role authorization', () => {
  test('applies institution, branch, batch, and custom coordinator scopes', () => {
    const profile = { institution: 'Example University', branch: 'CSE', batch: 2026 };
    assert.equal(scopeMatchesStudent([{ institution: 'Example University', branches: [], batches: [] }], profile), true);
    assert.equal(scopeMatchesStudent([{ institution: 'Example University', branches: ['CSE'], batches: [] }], profile), true);
    assert.equal(scopeMatchesStudent([{ institution: 'Example University', branches: [], batches: [2026] }], profile), true);
    assert.equal(scopeMatchesStudent([{ institution: 'Example University', branches: ['CSE'], batches: [2026] }], profile), true);
    assert.equal(scopeMatchesStudent([{ institution: 'Example University', branches: ['IT'], batches: [2026] }], profile), false);
    assert.equal(scopeMatchesStudent([{ institution: 'Example University', branches: ['CSE'], batches: [2025] }], profile), false);
    assert.equal(scopeMatchesStudent([{ institution: 'Another University', branches: [], batches: [] }], profile), false);
    assert.deepEqual(studentScopeFilter([]), { _id: { $exists: false } });
  });

  test('keeps drive scope within assigned branch and batch limits', () => {
    const scope = [{ institution: 'Example University', branches: ['CSE'], batches: [2026] }];
    assert.equal(driveMatchesScope(scope, {
      institution: 'Example University',
      branches: ['CSE'],
      batches: [2026],
    }), true);
    assert.equal(driveMatchesScope(scope, {
      institution: 'Example University',
      branches: ['IT'],
      batches: [2026],
    }), false);
    assert.equal(driveMatchesScope(scope, {
      institution: 'Example University',
      branches: ['CSE'],
      batches: [],
    }), false);
  });

  test('validates partial drive eligibility updates and placed-outcome references', () => {
    assert.deepEqual(placementDriveUpdateSchema.parse({
      title: 'Updated drive',
      eligibilityCriteria: { minCgpa: 8 },
    }), {
      title: 'Updated drive',
      eligibilityCriteria: { minCgpa: 8 },
    });
    assert.equal(studentPlacementStatusSchema.safeParse({ placementStatus: 'placed' }).success, false);
    assert.equal(studentPlacementStatusSchema.safeParse({
      placementStatus: 'placed',
      driveId: '888888888888888888888888',
      jobId: '555555555555555555555555',
    }).success, true);
    assert.equal(studentPlacementStatusSchema.safeParse({
      placementStatus: 'unplaced',
      driveId: '888888888888888888888888',
      jobId: '555555555555555555555555',
    }).success, false);
  });

  test('enforces recruiter, coordinator, student, and admin roles at backend routes', async () => {
    for (const account of accounts) {
      const isRecruiter = account.role === 'recruiter';
      const recruiterResponse = await requestAs(account, '/recruiters/me');
      assert.equal(recruiterResponse.status, isRecruiter ? 200 : 403, `${account.role} recruiter profile access`);

      const isCoordinatorOrAdmin = ['coordinator', 'admin'].includes(account.role);
      const driveResponse = await requestAs(account, '/placement-drives', { method: 'POST', body: '{}' });
      assert.equal(driveResponse.status, isCoordinatorOrAdmin ? 400 : 403, `${account.role} placement drive access`);

      const canManageJobs = ['recruiter', 'coordinator', 'admin'].includes(account.role);
      const jobResponse = await requestAs(account, '/jobs', { method: 'POST', body: '{}' });
      assert.equal(jobResponse.status, canManageJobs ? 400 : 403, `${account.role} job management access`);

      const studentResponse = await requestAs(account, '/applications/me?status=invalid');
      assert.equal(studentResponse.status, account.role === 'student' ? 400 : 403, `${account.role} student application access`);

      const canListStudents = isCoordinatorOrAdmin;
      const studentsResponse = await requestAs(account, '/students');
      assert.equal(studentsResponse.status, canListStudents ? 200 : 403, `${account.role} student information access`);

      const outcomeResponse = await requestAs(account, '/students/111111111111111111111111/placement-status', {
        method: 'PATCH',
        body: JSON.stringify({ placementStatus: 'placed' }),
      });
      assert.equal(outcomeResponse.status, isCoordinatorOrAdmin ? 400 : 403, `${account.role} placement outcome access`);

      const institutionResponse = await requestAs(account, '/students/111111111111111111111111/institution', {
        method: 'PUT',
        body: JSON.stringify({ institution: 'Example University' }),
      });
      assert.equal(institutionResponse.status, account.role === 'admin' ? 404 : 403, `${account.role} institution assignment access`);
    }
  });

  test('only administrators can assign coordinator scopes', async () => {
    for (const account of accounts) {
      const response = await requestAs(account, '/coordinators/222222222222222222222222/scopes', {
        method: 'PUT',
        body: JSON.stringify({ scopes: [] }),
      });
      assert.equal(response.status, account.role === 'admin' ? 404 : 403, account.role);
    }
  });
});
