import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { RoadmapService, parseRoadmapAiResponse } from '../src/services/roadmap.service.js';

const studentId = '111111111111111111111111';
const anotherStudentId = '222222222222222222222222';

class FakeQuery {
  constructor(resolve) {
    this.resolve = resolve;
  }

  select() { return this; }
  sort() { return this; }
  limit() { return this; }
  populate() { return this; }
  then(resolve, reject) { return Promise.resolve(this.resolve()).then(resolve, reject); }
}

const matches = (document, filter) => Object.entries(filter).every(([key, expected]) => {
  const actual = document[key];
  if (expected && typeof expected === 'object' && '$in' in expected) {
    return expected.$in.includes(actual);
  }
  if (expected && typeof expected === 'object' && '$ne' in expected) {
    return actual !== expected.$ne;
  }
  return String(actual) === String(expected);
});

const buildWeek = (weekNumber, version) => ({
  week: weekNumber,
  focus: `Focus ${weekNumber}`,
  checkpoint: `Checkpoint ${weekNumber}`,
  weeklyGoals: [`Goal ${weekNumber}`],
  skillPriorities: ['TypeScript'],
  tasks: Array.from({ length: 7 }, (_, index) => ({
    day: index + 1,
    title: `Task ${index + 1} ${version}`,
    topic: `Topic ${index + 1}`,
    skillPriority: 'TypeScript',
    practicalExercise: `Exercise ${index + 1}`,
    completionCriteria: `Complete exercise ${index + 1}`,
    estimatedMinutes: 45,
    resources: [{ title: 'TypeScript handbook', type: 'documentation' }],
  })),
});

const createHarness = ({ aiGenerator = async () => ({ weeks: [buildWeek(1, 'v1')] }) } = {}) => {
  const roadmaps = [];
  const progressItems = [];
  const confirmedAt = new Date();
  const profile = {
    userId: studentId,
    targetRole: 'Backend Engineer',
    skills: [
      { name: 'Node.js', category: 'backend', proficiency: 'intermediate', isVerified: true },
      { name: 'React', category: 'frontend', proficiency: 'advanced', isVerified: false },
    ],
  };
  const resume = {
    studentId,
    isActive: true,
    parsingStatus: 'completed',
    confirmedAt,
    parsedSkills: ['MongoDB'],
    parsedData: {
      skills: ['Node.js'],
      projects: [{ name: 'Verified API', description: 'Built an API', technologies: ['Node.js'] }],
      workExperience: [],
      education: [],
    },
  };
  const interview = {
    studentId,
    status: 'completed',
    evaluationStatus: 'completed',
    targetRole: 'Backend Engineer',
    overallScore: 62,
    feedbackSummary: { weaknesses: ['System design'], topicsToStudy: ['Caching'] },
  };
  const submission = {
    studentId,
    status: 'accepted',
    pointsAwarded: 100,
    passedTests: 8,
    totalTests: 8,
    language: 'javascript',
    challengeId: { title: 'Cache', topic: 'Hash maps', difficulty: 'easy' },
  };
  let roadmapCount = 0;

  const findFirst = (items, filter) => items.find((item) => matches(item, filter)) || null;
  const profileModel = { findOne: (filter) => new FakeQuery(() => matches(profile, filter) ? profile : null) };
  const resumeModel = { findOne: (filter) => new FakeQuery(() => matches(resume, filter) ? resume : null) };
  const interviewModel = { find: (filter) => new FakeQuery(() => [interview].filter((item) => matches(item, filter))) };
  const submissionModel = { find: (filter) => new FakeQuery(() => [submission].filter((item) => matches(item, filter))) };
  const roadmapModel = {
    findOne: (filter) => new FakeQuery(() => findFirst(roadmaps.filter((item) => matches(item, filter)), {})),
    async create(values) {
      const roadmap = { _id: `roadmap-${++roadmapCount}`, createdAt: new Date(), ...values };
      roadmaps.push(roadmap);
      return roadmap;
    },
    async updateOne(filter, update) {
      const roadmap = findFirst(roadmaps, filter);
      if (roadmap) Object.assign(roadmap, update.$set);
      return { matchedCount: roadmap ? 1 : 0 };
    },
  };
  const progressModel = {
    async bulkWrite(operations) {
      for (const { updateOne } of operations) {
        if (!findFirst(progressItems, updateOne.filter)) {
          progressItems.push(updateOne.update.$setOnInsert);
        }
      }
    },
    find: (filter) => new FakeQuery(() => progressItems.filter((item) => matches(item, filter))),
    async findOneAndUpdate(filter, update) {
      const item = findFirst(progressItems, filter);
      if (item) Object.assign(item, update.$set);
      return item;
    },
    async countDocuments(filter) {
      return progressItems.filter((item) => matches(item, filter)).length;
    },
  };
  return {
    roadmaps,
    progressItems,
    service: new RoadmapService({
      profileModel,
      resumeModel,
      interviewModel,
      submissionModel,
      roadmapModel,
      progressModel,
      aiGenerator,
    }),
  };
};

describe('career roadmap generation and progress', () => {
  test('validates parsed AI JSON and rejects invented resource URLs', () => {
    const valid = { weeks: [buildWeek(1, 'v1')] };
    assert.equal(parseRoadmapAiResponse(`\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``).weeks.length, 1);
    assert.throws(
      () => parseRoadmapAiResponse('{not valid JSON'),
      (error) => error.code === 'INVALID_ROADMAP_AI_RESPONSE'
    );
    valid.weeks[0].tasks[0].resources[0].url = 'https://unverified.example/';
    assert.throws(
      () => parseRoadmapAiResponse(JSON.stringify(valid)),
      (error) => error.code === 'INVALID_ROADMAP_AI_RESPONSE'
    );
  });

  test('generates once from verified student evidence and rejects duplicate creation', async () => {
    let aiCalls = 0;
    let aiInput;
    const { service, roadmaps } = createHarness({
      aiGenerator: async (input) => {
        aiCalls += 1;
        aiInput = input;
        return { weeks: [buildWeek(1, 'v1')] };
      },
    });

    const created = await service.generate({
      studentId,
      learningGoals: ['Prepare for system design interviews'],
      durationWeeks: 1,
      hoursPerWeek: 6,
    });
    const duplicate = await service.generate({ studentId, durationWeeks: 1 });

    assert.equal(created.created, true);
    assert.equal(duplicate.created, false);
    assert.equal(aiCalls, 1);
    assert.equal(roadmaps.length, 1);
    assert.deepEqual(aiInput.studentEvidence.verifiedSkills.map(({ name }) => name), ['Node.js', 'MongoDB']);
    assert.deepEqual(aiInput.mockInterviewPerformance[0].topicsToStudy, ['Caching']);
    assert.equal(aiInput.codingChallengePerformance.testPassRate, 100);
    assert.equal(created.roadmap.milestones[0].tasks.length, 7);
    assert.equal(created.roadmap.milestones[0].tasks[0].resources[0].url, null);
    assert.equal(created.roadmap.milestones[0].tasks[0].resources[0].source, 'ai_suggestion');
  });

  test('tracks task status, reports weekly progress, and scopes access to the owner', async () => {
    const { service } = createHarness();
    const { roadmap } = await service.generate({ studentId, durationWeeks: 1 });
    const stepId = roadmap.milestones[0].tasks[0].stepId;

    await service.updateTask({ studentId, stepId, status: 'completed', notes: 'Finished' });
    const progress = await service.getWeeklyProgress(studentId, 1);

    assert.equal(progress.totalTasks, 7);
    assert.equal(progress.completedTasks, 1);
    assert.equal(progress.weeks[0].completionPercentage, 14);
    await assert.rejects(
      service.getRoadmap(anotherStudentId, roadmap._id),
      (error) => error.statusCode === 404
    );
    await assert.rejects(
      service.updateTask({ studentId: anotherStudentId, stepId, status: 'completed' }),
      (error) => error.statusCode === 404
    );
  });

  test('preserves completed tasks on regeneration unless reset is requested', async () => {
    let generation = 0;
    const { service } = createHarness({
      aiGenerator: async () => ({ weeks: [buildWeek(1, `v${++generation}`)] }),
    });
    const first = await service.generate({ studentId, durationWeeks: 1 });
    const completedTask = first.roadmap.milestones[0].tasks[0];
    await service.updateTask({ studentId, stepId: completedTask.stepId, status: 'completed' });

    const regenerated = await service.regenerate({ studentId });
    const preserved = regenerated.roadmap.milestones[0].tasks.find(({ stepId }) => stepId === completedTask.stepId);
    assert.equal(regenerated.preservedCompletedTasks, 1);
    assert.equal(preserved.status, 'completed');
    assert.equal(regenerated.roadmap.learningGoals.length, 0);

    const reset = await service.regenerate({ studentId, resetCompleted: true });
    assert.equal(reset.preservedCompletedTasks, 0);
    assert.equal(reset.roadmap.milestones[0].tasks.every(({ status }) => status === 'pending'), true);
  });

  test('rejects invalid AI roadmap structures before persistence', async () => {
    const { service, roadmaps } = createHarness({
      aiGenerator: async () => ({ weeks: [{ week: 1, tasks: [] }] }),
    });
    await assert.rejects(
      service.generate({ studentId, durationWeeks: 1 }),
      (error) => error.code === 'INVALID_ROADMAP_AI_RESPONSE'
    );
    assert.equal(roadmaps.length, 0);
  });

  test('rejects AI plans that exceed the requested weekly time budget', async () => {
    const { service, roadmaps } = createHarness();
    await assert.rejects(
      service.generate({ studentId, durationWeeks: 1, hoursPerWeek: 1 }),
      (error) => error.code === 'INVALID_ROADMAP_AI_RESPONSE'
    );
    assert.equal(roadmaps.length, 0);
  });
});
