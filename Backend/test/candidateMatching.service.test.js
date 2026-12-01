import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CandidateMatchingService, jobFingerprint } from '../src/services/candidateMatching.service.js';
import { checkCandidateEligibility } from '../src/services/candidateEligibility.service.js';
import {
  calculateFinalRecommendationScore,
  calculateJdMatchScore,
  calculatePerformanceScore,
} from '../src/services/candidateScoring.service.js';

const jobId = '555555555555555555555555';
const companyId = '444444444444444444444444';
const studentId = '111111111111111111111111';
const recruiterId = '333333333333333333333333';
const fixedNow = new Date('2026-03-01T12:00:00.000Z');

const query = (value) => {
  const result = {
    select() { return result; },
    populate() { return result; },
    lean() { return result; },
    sort() { return result; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return result;
};

const makeJob = () => ({
  _id: jobId,
  companyId,
  title: 'Backend Engineer',
  description: 'Build Node.js APIs and maintain production services.',
  requiredSkills: ['Node.js'],
  optionalSkills: ['MongoDB'],
  eligibilityCriteria: {
    minCgpa: 7,
    allowedBranches: ['CSE'],
    allowedBatches: [2026],
    maxActiveBacklogs: 0,
  },
  status: 'published',
  deadline: new Date('2026-12-01T00:00:00.000Z'),
  recommendationStatus: 'processing',
  recommendationGeneration: 1,
  recommendationsUpdatedAt: null,
});

describe('candidate matching and recommendation scoring', () => {
  test('uses existing score domains and applies the configured final-score weights', () => {
    const performance = calculatePerformanceScore({
      interviews: [80, 100],
      projectReviews: [60],
      codingScores: [90, 70],
    });
    assert.equal(performance.performanceScore, 77);
    assert.deepEqual(performance.breakdown.coverage, ['mockInterview', 'projectReview', 'codingChallenge']);
    assert.equal(calculateFinalRecommendationScore(90, 80), 86);
    assert.equal(calculateFinalRecommendationScore(90, null), null);
    assert.equal(calculatePerformanceScore({}).performanceScore, null);
  });

  test('calculates JD compatibility deterministically from validated semantic indexes', () => {
    const score = calculateJdMatchScore({
      requirements: { requiredSkills: ['Node.js'], preferredSkills: ['MongoDB'], requiredDegree: null, minimumCgpa: 0 },
      candidate: { projects: [{}, {}], experiences: [{}] },
      aiMatch: {
        matchedRequiredSkillIndexes: [0],
        matchedPreferredSkillIndexes: [],
        relevantProjectIndexes: [0],
        relevantExperienceIndexes: [0],
      },
      eligibility: { status: 'eligible' },
    });
    assert.equal(score, 78);
  });

  test('marks missing mandatory information incomplete rather than eligible', () => {
    const result = checkCandidateEligibility({
      profile: {
        verified: 'verified',
        branch: 'CSE',
        batch: 2026,
        cgpa: 0,
        academicHistory: { activeBacklogs: 0 },
        education: [],
      },
      resume: null,
      job: { eligibilityCriteria: { minCgpa: 7, allowedBranches: ['CSE'], allowedBatches: [2026], maxActiveBacklogs: 0 } },
      requirements: { minimumCgpa: 0, requiredDegree: null, minimumExperienceYears: null, eligibleBranches: [], eligibleGraduationYears: [] },
    });
    assert.equal(result.status, 'incomplete');
    assert.deepEqual(result.informationGaps, ['CGPA']);

    const failedBranch = checkCandidateEligibility({
      profile: {
        verified: 'verified',
        branch: 'ECE',
        batch: 2026,
        cgpa: 8,
        academicHistory: { activeBacklogs: 0 },
      },
      resume: null,
      job: { eligibilityCriteria: { minCgpa: 7, allowedBranches: ['CSE'], allowedBatches: [2026], maxActiveBacklogs: 0 } },
      requirements: { minimumCgpa: 0, requiredDegree: null, minimumExperienceYears: null, eligibleBranches: [], eligibleGraduationYears: [] },
    });
    assert.equal(failedBranch.status, 'ineligible');
  });

  test('does not pass missing or mismatched mandatory certification requirements', () => {
    const job = { eligibilityCriteria: { maxActiveBacklogs: 0 } };
    const requirements = {
      minimumCgpa: 0,
      minimumExperienceYears: 0,
      requiredDegree: null,
      mandatoryCertifications: ['AWS Certified Developer'],
      eligibleBranches: [],
      eligibleGraduationYears: [],
    };
    const profile = {
      verified: 'verified',
      branch: 'CSE',
      batch: 2026,
      cgpa: 8,
      academicHistory: { activeBacklogs: 0 },
      certifications: [],
    };

    const missing = checkCandidateEligibility({ profile, resume: null, job, requirements });
    assert.equal(missing.status, 'incomplete');
    assert.deepEqual(missing.informationGaps, ['certifications']);

    const mismatch = checkCandidateEligibility({
      profile: { ...profile, certifications: [{ name: 'Azure Fundamentals' }] },
      resume: null,
      job,
      requirements,
    });
    assert.equal(mismatch.status, 'ineligible');

    const matched = checkCandidateEligibility({
      profile: { ...profile, certifications: [{ name: 'AWS Certified Developer Associate' }] },
      resume: null,
      job,
      requirements,
    });
    assert.equal(matched.status, 'eligible');
  });

  test('enforces recruiter role and company membership on job access', async () => {
    const job = makeJob();
    const service = new CandidateMatchingService({
      Job: { findById: () => query(job) },
      Company: {
        findOne: (filter) => query(
          filter.recruiters === recruiterId ? { _id: companyId } : null
        ),
      },
    });
    assert.equal(await service.findAuthorizedJob(jobId, { _id: recruiterId, role: 'recruiter' }), job);
    await assert.rejects(
      service.findAuthorizedJob(jobId, { _id: studentId, role: 'student' }),
      { code: 'JOB_ACCESS_DENIED', statusCode: 403 }
    );
    for (const role of ['coordinator', 'admin']) {
      await assert.rejects(
        service.findAuthorizedJob(jobId, { _id: recruiterId, role }),
        { code: 'JOB_ACCESS_DENIED', statusCode: 403 }
      );
    }
    await assert.rejects(
      service.findAuthorizedJob(jobId, { _id: '222222222222222222222222', role: 'recruiter' }),
      { code: 'COMPANY_ACCESS_DENIED', statusCode: 403 }
    );
    await assert.rejects(
      service.findAuthorizedJob('invalid', { _id: recruiterId, role: 'recruiter' }),
      { code: 'INVALID_ID', statusCode: 400 }
    );
  });

  test('rejects invalid semantic-match indexes instead of persisting an unsafe result', async () => {
    const service = new CandidateMatchingService({
      aiRequester: async () => ({
        candidates: [{
          index: 0,
          matchedRequiredSkillIndexes: [1],
          matchedPreferredSkillIndexes: [],
          relevantProjectIndexes: [],
          relevantExperienceIndexes: [],
          explanation: 'Invalid skill index.',
        }],
      }),
    });
    await assert.rejects(
      service.matchCandidateBatch(
        makeJob(),
        {
          requiredSkills: ['Node.js'],
          preferredSkills: [],
          responsibilities: [],
        },
        [{
          index: 0,
          evidence: { skills: ['Node.js'], education: [], projects: [], experiences: [] },
        }]
      ),
      { code: 'INVALID_CANDIDATE_MATCH_AI_RESPONSE', statusCode: 502 }
    );
  });

  test('returns authorized candidate data without exposing unfiltered parsed resume data', async () => {
    const job = makeJob();
    job.recommendationStatus = 'completed';
    job.recommendationFingerprint = jobFingerprint(job);
    const resume = {
      _id: '888888888888888888888888',
      studentId,
      fileName: 'resume.pdf',
      fileUrl: 'https://storage.example/resume.pdf',
      parsedSkills: ['Node.js'],
      parsedEducation: [],
      parsedProjects: [],
      parsedExperience: [],
      parsedData: { personal: { email: 'private@student.example' } },
    };
    const service = new CandidateMatchingService({
      Job: { findById: () => query(job) },
      CandidateRecommendation: {
        findOne: () => query({
          _id: '999999999999999999999999',
          jobId,
          studentId: { _id: studentId, name: 'Student Name', email: 'student@example.test' },
          profileFingerprint: 'internal-fingerprint',
          matchingRunId: 'internal-run',
          eligibilityStatus: 'eligible',
          relevantProjectIndexes: [],
          relevantExperienceIndexes: [],
        }),
      },
      StudentProfile: {
        findOne: () => query({
          userId: studentId,
          verified: 'verified',
          branch: 'CSE',
          projects: [],
          workExperience: [],
          internships: [],
        }),
      },
      Resume: { findOne: () => query(resume) },
      ProjectReview: { find: () => query([]) },
    });

    const result = await service.getRecommendation(job, studentId);
    assert.equal(result.studentId.email, 'student@example.test');
    assert.equal(result.resume.fileUrl, resume.fileUrl);
    assert.equal(result.resume.parsedData, undefined);
    assert.equal(result.profileFingerprint, undefined);
    assert.equal(result.matchingRunId, undefined);
  });

  test('runs an end-to-end recommendation using persisted profile and performance records', async () => {
    const job = makeJob();
    job.recommendationWorkerId = 'worker-token';
    job.recommendationFingerprint = jobFingerprint(job);
    const profile = {
      userId: studentId,
      verified: 'verified',
      branch: 'CSE',
      batch: 2026,
      cgpa: 8.5,
      academicHistory: { activeBacklogs: 0 },
      skills: [{ name: 'Node.js' }],
      education: [{ degree: 'B.Tech', fieldOfStudy: 'Computer Science' }],
      projects: [{ title: 'API service', description: 'Built a Node.js REST API.', technologies: ['Node.js'] }],
      internships: [],
      workExperience: [{ role: 'Backend intern', description: 'Built API endpoints.' }],
      updatedAt: fixedNow,
    };
    const profileWithoutScores = { ...profile, userId: '222222222222222222222222' };
    const persisted = [];
    const aiRequester = async () => {
      if (!aiRequester.calls++) {
        return {
          mandatorySkills: ['Node.js'],
          mandatoryCertifications: [],
          preferredSkills: ['MongoDB'],
          requiredDegree: null,
          minimumExperienceYears: null,
          minimumCgpa: null,
          eligibleBranches: [],
          eligibleGraduationYears: [],
          responsibilities: ['Build APIs'],
        };
      }
      return {
        candidates: [0, 1].map((index) => ({
          index,
          matchedRequiredSkillIndexes: [0],
          matchedPreferredSkillIndexes: [],
          relevantProjectIndexes: [0],
          relevantExperienceIndexes: [0],
          explanation: 'Node.js skills and API project evidence align with the role.',
        })),
      };
    };
    aiRequester.calls = 0;
    const queryRows = (rows) => ({
      select() { return this; },
      lean() { return this; },
      sort() { return this; },
      then(resolve, reject) { return Promise.resolve(rows).then(resolve, reject); },
      cursor() {
        return {
          async *[Symbol.asyncIterator]() {
            yield* rows;
          },
        };
      },
    });
    const service = new CandidateMatchingService({
      now: () => fixedNow,
      workerId: 'worker',
      aiRequester,
      Job: {
        findById: () => query(job),
        findOne: (filter) => query(
          filter.recommendationWorkerId === job.recommendationWorkerId ? { _id: jobId } : null
        ),
        async updateOne(filter, update) {
          if (filter.recommendationWorkerId && filter.recommendationWorkerId !== job.recommendationWorkerId) {
            return { matchedCount: 0 };
          }
          Object.assign(job, update.$set || {});
          if (update.$inc) {
            for (const [key, amount] of Object.entries(update.$inc)) job[key] = (job[key] || 0) + amount;
          }
          return { matchedCount: 1 };
        },
      },
      CandidateRecommendation: {
        find: () => queryRows([]),
        async bulkWrite(operations) {
          for (const operation of operations) persisted.push(operation.updateOne.update.$set);
        },
        async deleteMany(filter) {
          const removed = persisted.filter((record) => record.matchingRunId !== filter.matchingRunId.$ne);
          removed.forEach((record) => persisted.splice(persisted.indexOf(record), 1));
        },
      },
      StudentProfile: {
        exists: async () => true,
        find: () => queryRows([profile, profileWithoutScores]),
      },
      User: {
        exists: async () => true,
        find: () => queryRows([{ _id: studentId }, { _id: profileWithoutScores.userId }]),
      },
      Resume: { find: () => queryRows([]) },
      MockInterview: {
        aggregate: async () => [{ _id: studentId, scores: [90] }],
      },
      ProjectReview: {
        aggregate: async () => [],
        find: () => queryRows([]),
      },
      CodingSubmission: { aggregate: async () => [] },
    });

    await service.processClaimedJob(job, job.recommendationWorkerId);
    assert.equal(job.recommendationStatus, 'completed');
    assert.equal(persisted.length, 2);
    assert.equal(persisted[0].eligibilityStatus, 'eligible');
    assert.equal(persisted[0].jdMatchScore, 90);
    assert.equal(persisted[0].performanceScore, 90);
    assert.equal(persisted[0].finalScore, 90);
    assert.deepEqual(persisted[0].matchedSkills, ['Node.js']);
    assert.equal(persisted[1].eligibilityStatus, 'incomplete');
    assert.equal(persisted[1].jdMatchScore, 90);
    assert.equal(persisted[1].performanceScore, null);
    assert.equal(persisted[1].finalScore, null);
    assert.deepEqual(persisted[1].informationGaps, ['overall performance scores']);
    assert.equal(aiRequester.calls, 2);
  });
});
