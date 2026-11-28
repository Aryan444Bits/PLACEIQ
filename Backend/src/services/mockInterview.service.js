import mongoose from 'mongoose';
import { InterviewMessage } from '../models/interviewMessage.model.js';
import { MockInterview } from '../models/mockInterview.model.js';
import { Resume } from '../models/resume.model.js';
import interviewAiService from './interviewAi.service.js';

const terminalStates = new Set(['completed', 'expired', 'failed']);
const expirableStates = ['created', 'waiting', 'active'];
const START_WINDOW_MS = 15 * 60 * 1000;

const serviceError = (code, message, statusCode) => {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
};

const toPublicSession = (interview, question = null) => {
  const now = Date.now();
  return {
    id: interview._id.toString(),
    title: interview.title,
    targetRole: interview.targetRole,
    category: interview.category,
    difficulty: interview.difficulty,
    durationMinutes: interview.durationMinutes,
    totalQuestions: interview.totalQuestions,
    questionsAnswered: interview.questionsAnswered,
    currentQuestionNumber: interview.currentQuestionNumber,
    currentState: interview.currentState,
    sessionStatus: interview.sessionStatus,
    evaluationStatus: interview.evaluationStatus,
    startedAt: interview.startedAt,
    joinExpiresAt: interview.joinExpiresAt,
    endTime: interview.endTime,
    remainingSeconds: interview.endTime
      ? Math.max(0, Math.ceil((new Date(interview.endTime).getTime() - now) / 1000))
      : null,
    question: question ? {
      questionNumber: question.questionIndex,
      questionType: question.questionType,
      questionText: question.questionText,
    } : null,
    overallScore: interview.overallScore,
    feedbackSummary: interview.currentState === 'completed' ? interview.feedbackSummary : null,
  };
};

class MockInterviewService {
  constructor({ Interview = MockInterview, Message = InterviewMessage, ResumeModel = Resume, ai = interviewAiService } = {}) {
    this.Interview = Interview;
    this.Message = Message;
    this.ResumeModel = ResumeModel;
    this.ai = ai;
  }

  async createSession({ studentId, resumeId, targetRole, category, difficulty, durationMinutes, title }) {
    if (resumeId) {
      const resume = await this.ResumeModel.findOne({ _id: resumeId, studentId, isActive: true }).select('_id');
      if (!resume) throw serviceError('RESUME_NOT_FOUND', 'Active resume not found.', 404);
    }

    const existing = await this.Interview.findOne({ studentId, holdsStudentLock: true });
    if (existing) {
      const now = new Date();
      const expiredBeforeStart = !existing.startedAt && existing.joinExpiresAt && existing.joinExpiresAt <= now;
      const expiredAfterStart = existing.endTime && existing.endTime <= now;
      if (expiredBeforeStart || expiredAfterStart) {
        await this.expire(existing._id);
      } else {
        throw serviceError('ACTIVE_INTERVIEW_EXISTS', 'Finish or wait for your active interview before creating another.', 409);
      }
    }

    try {
      const interview = await this.Interview.create({
        studentId,
        resumeId: resumeId || null,
        title: title || `${targetRole} Mock Interview`,
        targetRole,
        category,
        difficulty,
        durationMinutes,
        totalQuestions: Math.min(15, Math.max(3, Math.floor(durationMinutes / 5))),
        currentState: 'created',
        sessionStatus: 'active',
        holdsStudentLock: true,
        startedAt: null,
        joinExpiresAt: new Date(Date.now() + START_WINDOW_MS),
      });
      return toPublicSession(interview);
    } catch (error) {
      if (error.code === 11000) {
        throw serviceError('ACTIVE_INTERVIEW_EXISTS', 'Finish or wait for your active interview before creating another.', 409);
      }
      throw error;
    }
  }

  async findOwned(interviewId, studentId) {
    if (!mongoose.Types.ObjectId.isValid(interviewId)) {
      throw serviceError('INVALID_INTERVIEW_ID', 'Invalid interview ID.', 400);
    }
    const interview = await this.Interview.findOne({ _id: interviewId, studentId });
    if (!interview) throw serviceError('INTERVIEW_NOT_FOUND', 'Interview session not found.', 404);
    return interview;
  }

  async getSession({ interviewId, studentId }) {
    const interview = await this.findOwned(interviewId, studentId);
    const messages = await this.Message.find({ interviewId: interview._id })
      .sort({ questionIndex: 1 })
      .select('questionIndex questionType questionText userAnswer answeredAt evaluation');
    return {
      ...toPublicSession(interview),
      conversationHistory: messages,
    };
  }

  async join({ interviewId, studentId }) {
    let interview = await this.findOwned(interviewId, studentId);
    if (terminalStates.has(interview.currentState) || interview.sessionStatus !== 'active') {
      throw serviceError('INTERVIEW_NOT_JOINABLE', 'This interview is no longer available to join.', 409);
    }
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    if (interview.currentState === 'created') {
      interview = await this.Interview.findOneAndUpdate(
        { _id: interview._id, currentState: 'created', sessionStatus: 'active' },
        { $set: { currentState: 'waiting' } },
        { new: true }
      ) || await this.findOwned(interviewId, studentId);
    }
    return toPublicSession(interview);
  }

  hasExpired(interview, now = new Date()) {
    return Boolean(
      (interview.endTime && new Date(interview.endTime) <= now)
      || (!interview.startedAt && interview.joinExpiresAt && new Date(interview.joinExpiresAt) <= now)
    );
  }

  async start({ interviewId, studentId, onStarted }) {
    let interview = await this.findOwned(interviewId, studentId);
    if (terminalStates.has(interview.currentState) || interview.sessionStatus !== 'active') {
      throw serviceError('INTERVIEW_NOT_STARTABLE', 'This interview cannot be started.', 409);
    }
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    if (interview.currentState === 'created' || (interview.currentState === 'waiting' && !interview.startedAt)) {
      const startedAt = new Date();
      interview = await this.Interview.findOneAndUpdate(
        {
          _id: interview._id,
          currentState: { $in: ['created', 'waiting'] },
          startedAt: null,
          sessionStatus: 'active',
        },
        {
          $set: {
            currentState: 'waiting',
            startedAt,
            endTime: new Date(startedAt.getTime() + interview.durationMinutes * 60 * 1000),
            currentQuestionNumber: 1,
          },
        },
        { new: true }
      ) || await this.findOwned(interviewId, studentId);
    }
    if (onStarted && interview.startedAt) await onStarted(toPublicSession(interview));
    return this.ensureCurrentQuestion(interview);
  }

  async findCurrentQuestion(interview) {
    if (!interview.currentQuestionNumber) return null;
    return this.Message.findOne({
      interviewId: interview._id,
      questionIndex: interview.currentQuestionNumber,
    });
  }

  async reconcileAnsweredQuestion(interview) {
    if (interview.currentState !== 'active') return interview;
    const current = await this.findCurrentQuestion(interview);
    if (!current?.userAnswer) return interview;
    return this.advanceAfterAnswer(interview, current.questionIndex);
  }

  async advanceAfterAnswer(interview, questionNumber) {
    const nextQuestionNumber = questionNumber + 1;
    const isComplete = questionNumber >= interview.totalQuestions;
    const update = {
      $set: {
        currentState: isComplete ? 'completing' : 'waiting',
        ...(isComplete ? { evaluationStatus: 'not_started' } : { currentQuestionNumber: nextQuestionNumber }),
      },
      $inc: { questionsAnswered: 1 },
    };
    const advanced = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'active',
        currentQuestionNumber: questionNumber,
        sessionStatus: 'active',
      },
      update,
      { new: true }
    );
    if (advanced) return advanced;

    const latest = await this.findOwned(interview._id, interview.studentId);
    if (latest.currentQuestionNumber > questionNumber || latest.currentState === 'completing') return latest;
    return latest;
  }

  async ensureCurrentQuestion(interview) {
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    interview = await this.reconcileAnsweredQuestion(interview);
    if (interview.currentState === 'completing') {
      return this.completeInterview(interview);
    }
    if (interview.currentState === 'active') {
      const current = await this.findCurrentQuestion(interview);
      if (current) return toPublicSession(interview, current);
    }
    if (interview.currentState !== 'waiting') {
      throw serviceError('INTERVIEW_NOT_ACTIVE', 'Interview is not ready for a question.', 409);
    }

    const questionNumber = interview.currentQuestionNumber;
    if (!questionNumber || questionNumber > interview.totalQuestions) {
      throw serviceError('INTERVIEW_STATE_INVALID', 'Interview question state is invalid.', 409);
    }
    let question = await this.Message.findOne({ interviewId: interview._id, questionIndex: questionNumber });
    if (!question) {
      const history = await this.Message.find({ interviewId: interview._id })
        .sort({ questionIndex: 1 })
        .select('questionText userAnswer');
      const generated = await this.ai.generateQuestion({ interview, history });
      if (this.hasExpired(interview)) {
        await this.expire(interview._id);
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      try {
        question = await this.Message.create({
          interviewId: interview._id,
          questionIndex: questionNumber,
          questionType: generated.questionType,
          questionText: generated.questionText,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        question = await this.Message.findOne({ interviewId: interview._id, questionIndex: questionNumber });
      }
    }

    const active = await this.Interview.findOneAndUpdate(
      { _id: interview._id, currentState: 'waiting', currentQuestionNumber: questionNumber, sessionStatus: 'active' },
      { $set: { currentState: 'active' }, $addToSet: { conversationHistory: question._id } },
      { new: true }
    ) || await this.findOwned(interview._id, interview.studentId);
    return toPublicSession(active, active.currentState === 'active' ? question : null);
  }

  async answer({ interviewId, studentId, questionNumber, answer, requestId, latencyMs }) {
    let interview = await this.findOwned(interviewId, studentId);
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }

    const existing = await this.Message.findOne({
      interviewId: interview._id,
      questionIndex: questionNumber,
    });
    if (!existing) throw serviceError('QUESTION_NOT_FOUND', 'Interview question not found.', 404);
    if (existing.userAnswer !== null && existing.userAnswer !== undefined) {
      if (existing.userAnswer !== answer) {
        throw serviceError('ANSWER_ALREADY_SUBMITTED', 'An answer has already been submitted for this question.', 409);
      }
      interview = await this.reconcileAnsweredQuestion(interview);
      return {
        duplicate: true,
        ...await this.ensureCurrentQuestionOrSnapshot(interview),
      };
    }
    if (interview.currentState !== 'active' || interview.currentQuestionNumber !== questionNumber) {
      throw serviceError('INTERVIEW_NOT_ACTIVE', 'This is not the active interview question.', 409);
    }

    const savedAnswer = await this.Message.findOneAndUpdate(
      { _id: existing._id, userAnswer: null },
      {
        $set: {
          userAnswer: answer,
          answeredAt: new Date(),
          answerRequestId: requestId || null,
          latencyMs: Number.isFinite(latencyMs) && latencyMs >= 0 ? Math.min(latencyMs, 3600000) : null,
        },
      },
      { new: true }
    );
    if (!savedAnswer) {
      return this.answer({ interviewId, studentId, questionNumber, answer, requestId, latencyMs });
    }

    interview = await this.advanceAfterAnswer(interview, questionNumber);
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    return this.ensureCurrentQuestion(interview);
  }

  async ensureCurrentQuestionOrSnapshot(interview) {
    if (interview.currentState === 'waiting') return this.ensureCurrentQuestion(interview);
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    const current = await this.findCurrentQuestion(interview);
    return toPublicSession(interview, current);
  }

  async completeInterview(interview) {
    if (interview.currentState === 'completed') return toPublicSession(interview);
    const claimed = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'completing',
        evaluationStatus: { $in: ['not_started', 'failed'] },
      },
      { $set: { evaluationStatus: 'processing' } },
      { new: true }
    );
    if (!claimed) {
      const current = await this.findOwned(interview._id, interview.studentId);
      return toPublicSession(current);
    }

    try {
      const history = await this.Message.find({ interviewId: claimed._id })
        .sort({ questionIndex: 1 })
        .select('questionText userAnswer');
      const evaluation = await this.ai.evaluateInterview({ interview: claimed, history });
      const completedAt = new Date();
      const completed = await this.Interview.findOneAndUpdate(
        { _id: claimed._id, currentState: 'completing', evaluationStatus: 'processing' },
        {
          $set: {
            currentState: 'completed',
            sessionStatus: 'completed',
            status: 'completed',
            evaluationStatus: 'completed',
            overallScore: evaluation.score,
            feedbackSummary: {
              strengths: evaluation.strengths,
              weaknesses: evaluation.weaknesses,
              recommendations: evaluation.recommendations,
              overallSummary: evaluation.overallSummary,
            },
            completedAt,
            endedAt: completedAt,
            holdsStudentLock: false,
          },
        },
        { new: true }
      );
      return toPublicSession(completed || await this.findOwned(claimed._id, claimed.studentId));
    } catch (error) {
      await this.Interview.updateOne(
        { _id: claimed._id, currentState: 'completing', evaluationStatus: 'processing' },
        {
          $set: {
            currentState: 'failed',
            sessionStatus: 'failed',
            status: 'abandoned',
            evaluationStatus: 'failed',
            endedAt: new Date(),
            holdsStudentLock: false,
          },
        }
      );
      error.interviewId = claimed._id.toString();
      error.interviewState = 'failed';
      throw error;
    }
  }

  async finish({ interviewId, studentId }) {
    const interview = await this.findOwned(interviewId, studentId);
    if (interview.currentState === 'completed') return toPublicSession(interview);
    if (!['active', 'waiting'].includes(interview.currentState) || !interview.questionsAnswered) {
      throw serviceError('INTERVIEW_NOT_FINISHABLE', 'Answer at least one question before finishing the interview.', 409);
    }
    const completing = await this.Interview.findOneAndUpdate(
      { _id: interview._id, currentState: { $in: ['active', 'waiting'] }, sessionStatus: 'active' },
      { $set: { currentState: 'completing', evaluationStatus: 'not_started' } },
      { new: true }
    ) || await this.findOwned(interviewId, studentId);
    return this.completeInterview(completing);
  }

  async resume({ interviewId, studentId }) {
    let interview = await this.findOwned(interviewId, studentId);
    if (terminalStates.has(interview.currentState) || interview.sessionStatus !== 'active') {
      throw serviceError('INTERVIEW_NOT_RESUMABLE', 'This interview can no longer be resumed.', 409);
    }
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    interview = await this.reconcileAnsweredQuestion(interview);
    if (interview.currentState === 'waiting') return this.ensureCurrentQuestion(interview);
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    const current = await this.findCurrentQuestion(interview);
    return toPublicSession(interview, current);
  }

  async expire(interviewId) {
    const now = new Date();
    return this.Interview.findOneAndUpdate(
      {
        _id: interviewId,
        sessionStatus: 'active',
        currentState: { $in: expirableStates },
        $or: [
          { endTime: { $lte: now } },
          { startedAt: null, joinExpiresAt: { $lte: now } },
        ],
      },
      {
        $set: {
          currentState: 'expired',
          sessionStatus: 'expired',
          status: 'abandoned',
          endedAt: now,
          holdsStudentLock: false,
        },
      },
      { new: true }
    );
  }

  async recoverPending() {
    await this.Interview.updateMany(
      { currentState: 'completing', evaluationStatus: 'processing' },
      { $set: { evaluationStatus: 'not_started' } }
    );
    const pending = await this.Interview.find({ currentState: 'completing', sessionStatus: 'active' });
    for (const interview of pending) {
      try {
        await this.completeInterview(interview);
      } catch (error) {
        console.error(`Interview recovery failed for ${interview._id}:`, error.message);
      }
    }
    const expired = await this.Interview.find({
      sessionStatus: 'active',
      currentState: { $in: expirableStates },
      $or: [
        { endTime: { $lte: new Date() } },
        { startedAt: null, joinExpiresAt: { $lte: new Date() } },
      ],
    }).select('_id');
    await Promise.all(expired.map(({ _id }) => this.expire(_id)));
  }
}

export const mockInterviewService = new MockInterviewService();
export { MockInterviewService, toPublicSession };
export default mockInterviewService;
