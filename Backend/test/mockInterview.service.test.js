import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MockInterviewService } from '../src/services/mockInterview.service.js';

const interviewId = '111111111111111111111111';
const studentId = '222222222222222222222222';

const compareValue = (actual, expected) => {
  if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
    if ('$in' in expected && !expected.$in.includes(actual)) return false;
    if ('$gt' in expected && !(new Date(actual) > expected.$gt)) return false;
    if ('$gte' in expected && !(new Date(actual) >= expected.$gte)) return false;
    if ('$lt' in expected && !(actual < expected.$lt)) return false;
    if ('$lte' in expected && !(new Date(actual) <= expected.$lte)) return false;
    if ('$ne' in expected && actual === expected.$ne) return false;
    if ('$exists' in expected && Boolean(actual !== undefined) !== expected.$exists) return false;
    return true;
  }
  if (actual instanceof Date && expected instanceof Date) return actual.getTime() === expected.getTime();
  return String(actual ?? '') === String(expected ?? '');
};

const matches = (document, filter) => Object.entries(filter).every(([key, expected]) => {
  if (key === '$or') return expected.some((condition) => matches(document, condition));
  if (key === '$and') return expected.every((condition) => matches(document, condition));
  return compareValue(document[key], expected);
});

class FakeQuery {
  constructor(items) {
    this.items = items;
  }

  sort() {
    this.items.sort((left, right) => left.questionIndex - right.questionIndex);
    return this;
  }

  select(fields) {
    const selected = new Set(fields.split(/\s+/));
    this.items = this.items.map((item) => Object.fromEntries(
      Object.entries(item).filter(([key]) => selected.has(key) || key === '_id')
    ));
    return this;
  }

  skip(count) {
    this.items = this.items.slice(count);
    return this;
  }

  limit(count) {
    this.items = this.items.slice(0, count);
    return this;
  }

  then(resolve, reject) {
    return Promise.resolve(this.items).then(resolve, reject);
  }
}

const createHarness = ({ profileData, resumeData, evaluationFailures = 0 } = {}) => {
  const interviews = [];
  const messages = [];
  let nextMessageId = 0;
  let turnCount = 0;
  let finalEvaluationCount = 0;
  const defaultProfile = {
    skills: [{ name: 'Node.js' }, { name: 'MongoDB' }],
    projects: [{ title: 'CareerSync', description: 'A career preparation platform', technologies: ['Node.js'] }],
    workExperience: [{ role: 'Developer Intern', company: 'Example Co', description: 'Built APIs' }],
    internships: [],
    education: [],
  };
  const defaultResume = {
    _id: '333333333333333333333333',
    confirmedAt: new Date(),
    parsingStatus: 'completed',
    parsedSkills: ['JavaScript'],
    parsedData: {
      skills: {},
      projects: [{ name: 'CareerSync', description: 'Interview practice', technologies: ['React'] }],
      workExperience: [],
      internships: [],
      education: [],
    },
  };

  const Interview = {
    async findOne(filter) {
      return interviews.find((document) => matches(document, filter)) || null;
    },
    find(filter) {
      return new FakeQuery(interviews.filter((document) => matches(document, filter)));
    },
    async countDocuments(filter) {
      return interviews.filter((document) => matches(document, filter)).length;
    },
    async updateMany(filter, update) {
      const documents = interviews.filter((document) => matches(document, filter));
      documents.forEach((document) => Object.assign(document, update.$set || {}));
      return { matchedCount: documents.length, modifiedCount: documents.length };
    },
    async create(values) {
      const document = {
        _id: interviewId,
        createdAt: new Date(),
        questionsAnswered: 0,
        currentQuestionNumber: 0,
        evaluationStatus: 'not_started',
        ...values,
      };
      interviews.push(document);
      return document;
    },
    async findOneAndUpdate(filter, update) {
      const document = interviews.find((candidate) => matches(candidate, filter));
      if (!document) return null;
      Object.assign(document, update.$set || {});
      for (const [key, increment] of Object.entries(update.$inc || {})) {
        document[key] = (document[key] || 0) + increment;
      }
      for (const [key, value] of Object.entries(update.$addToSet || {})) {
        document[key] ||= [];
        if (!document[key].some((item) => String(item) === String(value))) document[key].push(value);
      }
      return document;
    },
    async updateOne(filter, update) {
      const document = interviews.find((candidate) => matches(candidate, filter));
      if (document) Object.assign(document, update.$set || {});
      return { matchedCount: document ? 1 : 0 };
    },
  };

  const Message = {
    async findOne(filter) {
      return messages.find((document) => matches(document, filter)) || null;
    },
    find(filter) {
      return new FakeQuery(messages.filter((document) => matches(document, filter)));
    },
    async create(values) {
      if (messages.some((document) =>
        String(document.interviewId) === String(values.interviewId)
        && document.questionIndex === values.questionIndex
      )) {
        throw Object.assign(new Error('Duplicate question index'), { code: 11000 });
      }
      const document = {
        _id: `message-${++nextMessageId}`,
        userAnswer: null,
        evaluation: null,
        ...values,
      };
      messages.push(document);
      return document;
    },
    async findOneAndUpdate(filter, update) {
      const document = messages.find((candidate) => matches(candidate, filter));
      if (!document) return null;
      Object.assign(document, update.$set || {});
      return document;
    },
    async updateOne(filter, update) {
      const document = messages.find((candidate) => matches(candidate, filter));
      if (document) Object.assign(document, update.$set || {});
      return { matchedCount: document ? 1 : 0 };
    },
    async deleteOne(filter) {
      const index = messages.findIndex((document) => matches(document, filter));
      if (index >= 0) messages.splice(index, 1);
      return { deletedCount: index >= 0 ? 1 : 0 };
    },
  };

  const ai = {
    async generateQuestion({ interview }) {
      assert.deepEqual(interview.interviewContext.skills, ['JavaScript', 'Node.js', 'MongoDB']);
      assert.equal(interview.interviewContext.projects[0].title, 'CareerSync');
      return { questionText: 'How would you design a reliable API for this project?', questionType: 'technical' };
    },
    async evaluateAnswerAndGenerateNext({ interview }) {
      turnCount += 1;
      if (interview.currentQuestionNumber === 1) {
        await new Promise((resolve) => setTimeout(resolve, 40));
        return {
          shouldFollowUp: true,
          evaluation: {
            score: 8,
            correctness: 8,
            clarity: 7,
            depth: 8,
            feedback: 'Clear explanation.',
            strengths: ['Good API design'],
            improvements: [],
          },
          nextQuestion: {
            questionText: 'How would you handle database failures in that design?',
            questionType: 'technical',
          },
        };
      }
      return {
        shouldFollowUp: false,
        evaluation: {
          score: 7,
          correctness: 7,
          clarity: 7,
          depth: 6,
          feedback: 'A reasonable recovery strategy.',
          strengths: [],
          improvements: ['Discuss retries'],
        },
        nextQuestion: null,
      };
    },
    async evaluateInterview() {
      finalEvaluationCount += 1;
      if (evaluationFailures > 0) {
        evaluationFailures -= 1;
        throw Object.assign(new Error('Temporary final evaluation failure.'), {
          code: 'INTERVIEW_AI_TIMEOUT',
          statusCode: 504,
        });
      }
      const history = messages;
      return {
        score: 75,
        strengths: ['Clear reasoning'],
        weaknesses: [],
        incorrectConcepts: [],
        recommendations: ['Discuss trade-offs'],
        topicsToStudy: ['Distributed systems'],
        overallSummary: 'Professional interview summary.',
        questionEvaluations: history.map((message) => ({
          questionNumber: message.questionIndex,
          score: 75,
          technicalCorrectness: 7.5,
          conceptualUnderstanding: 7.5,
          problemSolving: 7,
          completeness: 7,
          relevance: 8,
          clarity: 8,
          communication: 8,
          resumeProjectKnowledge: 6,
          confidence: null,
          confidenceEvidence: null,
          feedback: 'Clear answer.',
          strengths: ['Clear reasoning'],
          improvements: ['Discuss trade-offs'],
          incorrectConcepts: [],
          topicsToStudy: ['Distributed systems'],
        })),
      };
    },
  };

  const service = new MockInterviewService({
    Interview,
    Message,
    ResumeModel: { findOne: async () => resumeData === undefined ? defaultResume : resumeData },
    ProfileModel: { findOne: async () => profileData === undefined ? defaultProfile : profileData },
    ai,
  });
  return {
    service,
    interviews,
    messages,
    get turnCount() { return turnCount; },
    get finalEvaluationCount() { return finalEvaluationCount; },
  };
};

describe('mock interview conversation service', () => {
  test('runs a contextual multi-question interview and serializes repeated answers', async () => {
    const harness = createHarness();
    const session = await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'medium',
      durationMinutes: 15,
    });
    const joined = await harness.service.join({ interviewId, studentId });
    assert.equal(joined.currentState, 'waiting');

    const first = await harness.service.start({ interviewId, studentId });
    assert.equal(first.question.questionNumber, 1);
    assert.match(first.question.questionText, /reliable API/);
    await assert.rejects(
      harness.service.answer({ interviewId, studentId, questionNumber: 1, answer: '   ' }),
      (error) => error.code === 'INVALID_INTERVIEW_ANSWER'
    );
    await assert.rejects(
      harness.service.answer({ interviewId, studentId, questionNumber: 1, answer: 'x'.repeat(10001) }),
      (error) => error.code === 'INVALID_INTERVIEW_ANSWER'
    );

    const firstAnswer = harness.service.answer({
      interviewId,
      studentId,
      questionNumber: 1,
      answer: 'I would validate requests and use clear resource boundaries.',
    });
    while (harness.turnCount === 0) await new Promise((resolve) => setTimeout(resolve, 1));
    const duplicateAnswer = harness.service.answer({
      interviewId,
      studentId,
      questionNumber: 1,
      answer: 'I would validate requests and use clear resource boundaries.',
    });
    const [advanced, duplicate] = await Promise.all([firstAnswer, duplicateAnswer]);
    assert.equal(advanced.question.questionNumber, 2);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.question.questionNumber, 2);
    assert.equal(harness.turnCount, 1);
    assert.equal(harness.messages[0].evaluation.feedback, 'Clear explanation.');

    const completed = await harness.service.answer({
      interviewId,
      studentId,
      questionNumber: 2,
      answer: 'I would use timeouts, bounded retries, and make writes idempotent.',
    });
    assert.equal(completed.currentState, 'completed');
    assert.equal(completed.questionsAnswered, 2);
    assert.equal(completed.feedbackSummary.overallSummary, 'Professional interview summary.');
    assert.equal(completed.report.overallScore, 75);
    assert.equal(completed.report.questions.length, 2);
    assert.equal(completed.report.questions[0].evaluation.score, 75);
    assert.equal(harness.messages.length, 2);
    assert.equal(session.currentState, 'created');
  });

  test('allows early finish after an answer and returns the persisted report', async () => {
    const harness = createHarness();
    await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'medium',
      durationMinutes: 15,
    });
    await harness.service.join({ interviewId, studentId });
    await harness.service.start({ interviewId, studentId });
    await harness.service.answer({
      interviewId,
      studentId,
      questionNumber: 1,
      answer: 'I would validate requests and define clear API boundaries.',
    });

    const completed = await harness.service.finish({ interviewId, studentId });
    assert.equal(completed.currentState, 'completed');
    assert.equal(completed.completionReason, 'manual');
    assert.equal(completed.report.questionsAnswered, 1);
    assert.equal(harness.interviews[0].evaluationAttempts, 1);

    const duplicateFinish = await harness.service.finish({ interviewId, studentId });
    assert.equal(duplicateFinish.currentState, 'completed');
    assert.equal(duplicateFinish.report.overallScore, 75);
    assert.equal(harness.interviews[0].evaluationAttempts, 1);
  });

  test('preserves the conversation and permits retry when final evaluation fails', async () => {
    const harness = createHarness({ evaluationFailures: 1 });
    await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'medium',
      durationMinutes: 15,
    });
    await harness.service.join({ interviewId, studentId });
    await harness.service.start({ interviewId, studentId });
    await harness.service.answer({
      interviewId,
      studentId,
      questionNumber: 1,
      answer: 'I would validate requests and define clear API boundaries.',
    });

    await assert.rejects(
      harness.service.finish({ interviewId, studentId }),
      (error) => error.code === 'INTERVIEW_AI_TIMEOUT'
    );
    assert.equal(harness.interviews[0].currentState, 'completing');
    assert.equal(harness.interviews[0].evaluationStatus, 'failed');
    assert.equal(harness.messages.length, 2);

    const retried = await harness.service.finish({ interviewId, studentId });
    assert.equal(retried.currentState, 'completed');
    assert.equal(retried.evaluationStatus, 'completed');
    assert.equal(retried.report.questions.length, 2);
    assert.equal(harness.interviews[0].evaluationAttempts, 2);
  });

  test('finalizes expired sessions from the persisted server deadline', async () => {
    const harness = createHarness();
    await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'medium',
      durationMinutes: 15,
    });
    await harness.service.join({ interviewId, studentId });
    await harness.service.start({ interviewId, studentId });
    harness.interviews[0].endTime = new Date(Date.now() - 1000);
    const expired = await harness.service.expireDue();

    assert.equal(expired.length, 1);
    assert.equal(expired[0].currentState, 'completed');
    assert.equal(expired[0].completionReason, 'timeout');
    assert.equal(expired[0].report.completionStatus, 'completed');
    await assert.rejects(
      harness.service.answer({
        interviewId,
        studentId,
        questionNumber: 1,
        answer: 'Too late.',
      }),
      (error) => error.code === 'INTERVIEW_EXPIRED'
    );
  });

  test('recovers a pre-start expiry without requesting an AI evaluation', async () => {
    const harness = createHarness();
    await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'medium',
      durationMinutes: 15,
    });
    harness.interviews[0].joinExpiresAt = new Date(Date.now() - 1000);

    const recovered = await harness.service.recoverPending();
    assert.equal(recovered, undefined);
    assert.equal(harness.interviews[0].currentState, 'expired');
    assert.equal(harness.interviews[0].evaluationStatus, 'completed');
    assert.equal(harness.interviews[0].overallScore, 0);
  });

  test('recovers and evaluates an expired active interview after a server restart', async () => {
    const harness = createHarness();
    await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'medium',
      durationMinutes: 15,
    });
    await harness.service.join({ interviewId, studentId });
    await harness.service.start({ interviewId, studentId });
    await harness.service.answer({
      interviewId,
      studentId,
      questionNumber: 1,
      answer: 'I would validate requests and define clear API boundaries.',
    });
    harness.interviews[0].endTime = new Date(Date.now() - 1000);

    await harness.service.recoverPending();

    assert.equal(harness.interviews[0].currentState, 'completed');
    assert.equal(harness.interviews[0].completionReason, 'timeout');
    assert.equal(harness.interviews[0].evaluationStatus, 'completed');
    assert.equal(harness.interviews[0].elapsedSeconds >= 0, true);
  });

  test('waits for in-flight answer processing before starting timeout evaluation', async () => {
    const harness = createHarness();
    await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'medium',
      durationMinutes: 15,
    });
    await harness.service.join({ interviewId, studentId });
    await harness.service.start({ interviewId, studentId });

    const answerPromise = harness.service.answer({
      interviewId,
      studentId,
      questionNumber: 1,
      answer: 'I would validate requests and define clear API boundaries.',
    });
    while (harness.turnCount === 0) await new Promise((resolve) => setTimeout(resolve, 1));
    harness.interviews[0].endTime = new Date(Date.now() - 1000);

    await harness.service.expireDue();
    assert.equal(harness.interviews[0].currentState, 'completing');
    assert.equal(harness.finalEvaluationCount, 0);

    const completed = await answerPromise;
    assert.equal(completed.currentState, 'completed');
    assert.equal(completed.completionReason, 'timeout');
    assert.equal(completed.questionsAnswered, 1);
    assert.equal(harness.finalEvaluationCount, 1);
    assert.equal(harness.messages.length, 1);
  });

  test('continues with target-role questions when confirmed resume data is unavailable', async () => {
    const harness = createHarness({ profileData: null, resumeData: null });
    await harness.service.createSession({
      studentId,
      targetRole: 'Backend Engineer',
      category: 'technical',
      difficulty: 'easy',
      durationMinutes: 15,
    });

    assert.equal(harness.interviews[0].resumeId, null);
    assert.deepEqual(harness.interviews[0].interviewContext.skills, []);
    assert.equal(harness.interviews[0].interviewContext.resumeConfirmed, false);
  });

  test('rejects a selected resume that has not been confirmed', async () => {
    const harness = createHarness({
      resumeData: {
        _id: '333333333333333333333333',
        confirmedAt: null,
        parsingStatus: 'completed',
        parsedData: {},
      },
    });
    await assert.rejects(
      harness.service.createSession({
        studentId,
        resumeId: '333333333333333333333333',
        targetRole: 'Backend Engineer',
        category: 'technical',
        difficulty: 'medium',
        durationMinutes: 15,
      }),
      (error) => error.code === 'RESUME_NOT_CONFIRMED'
    );
  });
});
