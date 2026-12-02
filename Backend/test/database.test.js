import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  User,
  StudentProfile,
  Resume,
  MockInterview,
  InterviewMessage,
  CodingChallenge,
  CodingSubmission,
  LearningRoadmap,
  RoadmapProgress,
  ProjectReview,
  Company,
  Job,
  JobApplication,
  Notification,
} from '../src/models/index.js';

describe('CareerSync AI Database Schema & Entity Tests', () => {
  const dummyId = new mongoose.Types.ObjectId();

  test('1. Model Registration & Compilation', () => {
    const registered = mongoose.modelNames();
    const expectedModels = [
      'User',
      'StudentProfile',
      'Resume',
      'MockInterview',
      'InterviewMessage',
      'CodingChallenge',
      'CodingSubmission',
      'CodingChallengeAttempt',
      'LearningRoadmap',
      'RoadmapProgress',
      'ProjectReview',
      'Company',
      'Job',
      'JobApplication',
      'Notification',
      'PlacementDrive',
    ];

    for (const name of expectedModels) {
      assert.ok(registered.includes(name), `Model ${name} should be registered in Mongoose`);
    }
  });

  test('2. User Schema Validation & Security Properties', async () => {
    // Valid instance
    const validUser = new User({
      name: 'Jane Doe',
      email: 'jane@college.edu',
      password: 'SecurePassword123',
      role: 'student',
    });
    await validUser.validate();

    // Invalid email format
    const invalidEmail = new User({
      name: 'Jane',
      email: 'not-an-email',
      password: 'password123',
    });
    await assert.rejects(async () => invalidEmail.validate(), (err) => {
      assert.ok(err.errors.email);
      return true;
    });

    // Invalid role enum
    const invalidRole = new User({
      name: 'Jane',
      email: 'jane2@college.edu',
      password: 'password123',
      role: 'superman',
    });
    await assert.rejects(async () => invalidRole.validate(), (err) => {
      assert.ok(err.errors.role);
      return true;
    });

    // Password must have select: false
    const passwordPath = User.schema.path('password');
    assert.strictEqual(passwordPath.options.select, false, 'Password must be excluded by default');
  });

  test('3. StudentProfile Schema Validation & Indexing', async () => {
    const validProfile = new StudentProfile({
      userId: dummyId,
      branch: 'CSE',
      batch: 2026,
      cgpa: 8.75,
      skills: [{ name: 'React', category: 'frontend', proficiency: 'advanced' }],
    });
    await validProfile.validate();

    // CGPA bounds validation
    const invalidCgpa = new StudentProfile({
      userId: dummyId,
      branch: 'CSE',
      batch: 2026,
      cgpa: 11.0,
    });
    await assert.rejects(async () => invalidCgpa.validate(), (err) => {
      assert.ok(err.errors.cgpa);
      return true;
    });

    // Check indexes
    const indexes = StudentProfile.schema.indexes();
    const hasBatchBranchIndex = indexes.some(
      ([idx]) => idx.batch === 1 && idx.branch === 1 && idx.verified === 1
    );
    assert.ok(hasBatchBranchIndex, 'StudentProfile must have { batch: 1, branch: 1, verified: 1 } compound index');
  });

  test('4. Resume Schema & Payload Protection', async () => {
    const validResume = new Resume({
      studentId: dummyId,
      fileName: 'resume.pdf',
      fileUrl: 'https://ik.imagekit.io/careersync/resumes/resume-123-456.pdf',
      fileId: 'ik-file-id-123',
      storedFileName: 'resume-123-456.pdf',
      fileSize: 102400,
      checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      storageProvider: 'imagekit',
    });
    await validResume.validate();

    // rawText must be select: false to protect query payloads
    const rawTextPath = Resume.schema.path('rawText');
    assert.strictEqual(rawTextPath.options.select, false, 'Resume rawText must have select: false');
  });

  test('5. MockInterview & InterviewMessage Structure', async () => {
    const validInterview = new MockInterview({
      studentId: dummyId,
      title: 'Full Stack Developer Mock Interview',
      targetRole: 'Full Stack Developer',
      category: 'technical',
      durationMinutes: 30,
      totalQuestions: 5,
    });
    await validInterview.validate();

    // Question limits validation
    const tooManyQuestions = new MockInterview({
      studentId: dummyId,
      title: 'Backend Engineer Mock Interview',
      targetRole: 'Backend Engineer',
      category: 'technical',
      durationMinutes: 30,
      totalQuestions: 25, // max is 15
    });
    await assert.rejects(async () => tooManyQuestions.validate(), (err) => {
      assert.ok(err.errors.totalQuestions);
      return true;
    });

    // InterviewMessage compound unique index
    const msgIndexes = InterviewMessage.schema.indexes();
    const hasUniqueTurnIndex = msgIndexes.some(
      ([idx, opts]) => idx.interviewId === 1 && idx.questionIndex === 1 && opts.unique === true
    );
    assert.ok(hasUniqueTurnIndex, 'InterviewMessage must have { interviewId: 1, questionIndex: 1 } unique compound index');
  });

  test('6. CodingChallenge Protected Test Cases & CodingSubmission', async () => {
    const validChallenge = new CodingChallenge({
      title: 'Two Sum',
      slug: 'two-sum',
      description: 'Find two numbers that add up to target',
      problemStatement: 'Return the indices of two numbers that add up to the target.',
      difficulty: 'easy',
      topic: 'Arrays',
      sampleTestCases: [{ input: '[2,7,11,15], 9', expectedOutput: '[0,1]', visibility: 'sample' }],
      testCases: [{ input: '[3,2,4], 6', expectedOutput: '[1,2]', visibility: 'hidden' }],
    });
    await validChallenge.validate();

    // Hidden test cases must be select: false
    const testCasesPath = CodingChallenge.schema.path('testCases');
    assert.strictEqual(testCasesPath.options.select, false, 'testCases must have select: false to protect hidden tests');

    // Leaderboard compound index on CodingSubmission
    const subIndexes = CodingSubmission.schema.indexes();
    const hasLeaderboardIndex = subIndexes.some(
      ([idx]) => idx.challengeId === 1 && idx.status === 1 && idx.pointsAwarded === -1 && idx.runtimeMs === 1
    );
    assert.ok(hasLeaderboardIndex, 'CodingSubmission must have leaderboard compound index');
  });

  test('7. LearningRoadmap & Idempotent RoadmapProgress', async () => {
    const validRoadmap = new LearningRoadmap({
      studentId: dummyId,
      targetRole: 'DevOps Engineer',
      durationWeeks: 8,
      milestones: [
        {
          week: 1,
          focus: 'Linux & Shell',
          checkpoint: 'Automate deployment with Bash',
          resources: [{ title: 'Linux Basics', url: 'https://example.com', type: 'article' }],
        },
      ],
    });
    await validRoadmap.validate();

    // RoadmapProgress compound unique index
    const progIndexes = RoadmapProgress.schema.indexes();
    const hasUniqueStepIndex = progIndexes.some(
      ([idx, opts]) => idx.roadmapId === 1 && idx.week === 1 && idx.stepId === 1 && opts.unique === true
    );
    assert.ok(hasUniqueStepIndex, 'RoadmapProgress must have { roadmapId: 1, week: 1, stepId: 1 } unique index');

    const activeRoadmapIndex = LearningRoadmap.schema.indexes().some(
      ([idx, opts]) => idx.studentId === 1
        && opts.unique === true
        && opts.partialFilterExpression?.status === 'active'
    );
    assert.ok(activeRoadmapIndex, 'Students must not have duplicate active roadmaps');
  });

  test('8. ProjectReview GitHub URL Validation', async () => {
    const validReview = new ProjectReview({
      studentId: dummyId,
      repoUrl: 'https://github.com/torvalds/linux',
      repoName: 'linux',
      owner: 'torvalds',
    });
    await validReview.validate();

    // Invalid GitHub URL
    const invalidUrl = new ProjectReview({
      studentId: dummyId,
      repoUrl: 'https://not-github.com/fake/repo',
      repoName: 'fake',
      owner: 'fake',
    });
    await assert.rejects(async () => invalidUrl.validate(), (err) => {
      assert.ok(err.errors.repoUrl);
      return true;
    });
  });

  test('9. Company, Job, & JobApplication Relationship & Duplicate Prevention', async () => {
    const validCompany = new Company({
      name: 'Google LLC',
      slug: 'google-llc',
    });
    await validCompany.validate();

    const validJob = new Job({
      title: 'Software Engineer',
      companyId: dummyId,
      recruiterId: dummyId,
      description: 'Full stack development',
      jobType: 'full_time',
      location: 'Bengaluru, India',
      requiredSkills: ['Node.js', 'React', 'MongoDB'],
      deadline: new Date(Date.now() + 86400000 * 30),
    });
    await validJob.validate();

    // JobApplication unique index: prevents duplicate applications to same job by same student
    const appIndexes = JobApplication.schema.indexes();
    const hasUniqueAppIndex = appIndexes.some(
      ([idx, opts]) => idx.jobId === 1 && idx.studentId === 1 && opts.unique === true
    );
    assert.ok(hasUniqueAppIndex, 'JobApplication must have { jobId: 1, studentId: 1 } unique compound index');

    // recruiterNotes must be select: false
    const notesPath = JobApplication.schema.path('recruiterNotes');
    assert.strictEqual(notesPath.options.select, false, 'recruiterNotes must have select: false');
  });

  test('10. Notification Schema & TTL Retention Index', async () => {
    const validNotification = new Notification({
      userId: dummyId,
      title: 'Interview Scheduled',
      message: 'Your mock interview is ready',
      type: 'interview_feedback',
    });
    await validNotification.validate();

    // TTL index: 90 days retention (7,776,000 seconds)
    const notifIndexes = Notification.schema.indexes();
    const hasTtlIndex = notifIndexes.some(
      ([idx, opts]) => idx.createdAt === 1 && opts.expireAfterSeconds === 7776000
    );
    assert.ok(hasTtlIndex, 'Notification must have 90-day TTL index on createdAt');
    const hasUniqueDedupeIndex = notifIndexes.some(
      ([idx, opts]) => idx.userId === 1
        && idx.dedupeKey === 1
        && opts.unique === true
        && opts.partialFilterExpression?.dedupeKey?.$type === 'string'
    );
    assert.ok(hasUniqueDedupeIndex, 'Notifications must be idempotent per user and dedupe key');
  });
});
