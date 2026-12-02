import mongoose from 'mongoose';
import env from '../config/env.js';
import { InterviewMessage } from '../models/interviewMessage.model.js';
import { MockInterview } from '../models/mockInterview.model.js';
import { Resume } from '../models/resume.model.js';
import { StudentProfile } from '../models/studentProfile.model.js';
import interviewAiService from './interviewAi.service.js';
import candidateMatchingService from './candidateMatching.service.js';

const terminalStates = new Set(['completed', 'expired', 'failed']);
const expirableStates = ['created', 'waiting', 'active', 'processing'];
const START_WINDOW_MS = 15 * 60 * 1000;
const MAX_ANSWER_BYTES = 10000;
const PROCESSING_WAIT_MS = 130000;
const PROCESSING_STALE_MS = env.OPENROUTER_TIMEOUT_MS * (env.OPENROUTER_MAX_RETRIES + 1) * 2 + 60000;
const MAX_EVALUATION_ATTEMPTS = 3;

const utcTimestamp = (value) => (value ? new Date(value).toISOString() : null);

const serviceError = (code, message, statusCode) => {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
};

const text = (value, limit = 1000) => (typeof value === 'string' ? value.trim().slice(0, limit) : '');

const uniqueStrings = (items, limit = 30) => {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).reduce((result, item) => {
    const value = text(typeof item === 'string' ? item : item?.name, 120);
    const key = value.toLowerCase();
    if (value && !seen.has(key) && result.length < limit) {
      seen.add(key);
      result.push(value);
    }
    return result;
  }, []);
};

const candidateContext = (profile, resume) => {
  const parsed = resume?.parsedData || {};
  const experience = [
    ...(Array.isArray(parsed.workExperience) ? parsed.workExperience : []).map((item) => ({
      role: text(item.jobTitle),
      company: text(item.company),
      description: text(Array.isArray(item.responsibilities) ? item.responsibilities.join('; ') : ''),
      duration: text(item.duration, 120),
    })),
    ...(Array.isArray(parsed.internships) ? parsed.internships : []).map((item) => ({
      role: text(item.role),
      company: text(item.organization),
      description: text(item.description),
      duration: text(item.duration, 120),
    })),
    ...(profile?.workExperience || []).map((item) => ({
      role: text(item.role),
      company: text(item.company),
      description: text(item.description),
      duration: '',
    })),
    ...(profile?.internships || []).map((item) => ({
      role: text(item.role),
      company: text(item.company),
      description: text(item.description),
      duration: '',
    })),
  ];
  const projects = [
    ...(Array.isArray(parsed.projects) ? parsed.projects : []).map((item) => ({
      title: text(item.name, 160),
      description: text(item.description),
      technologies: uniqueStrings(item.technologies, 12).join(', '),
    })),
    ...(profile?.projects || []).map((item) => ({
      title: text(item.title, 160),
      description: text(item.description),
      technologies: uniqueStrings(item.technologies, 12).join(', '),
    })),
  ];
  const education = [
    ...(Array.isArray(parsed.education) ? parsed.education : []).map((item) => ({
      degree: text(item.degree, 160),
      institution: text(item.college, 160),
      fieldOfStudy: '',
    })),
    ...(profile?.education || []).map((item) => ({
      degree: text(item.degree, 160),
      institution: text(item.institution, 160),
      fieldOfStudy: text(item.fieldOfStudy, 160),
    })),
  ];

  return {
    resumeConfirmed: Boolean(resume?.confirmedAt),
    skills: uniqueStrings([
      ...(resume?.parsedSkills || []),
      ...(profile?.skills || []).map((skill) => skill.name),
    ]),
    projects: projects.slice(0, 8),
    experience: experience.slice(0, 8),
    education: education.slice(0, 8),
  };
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
    evaluationAttempts: interview.evaluationAttempts || 0,
    currentQuestionNumber: interview.currentQuestionNumber,
    currentState: interview.currentState,
    sessionStatus: interview.sessionStatus,
    evaluationStatus: interview.evaluationStatus,
    completionReason: interview.completionReason || null,
    startedAt: utcTimestamp(interview.startedAt),
    joinExpiresAt: utcTimestamp(interview.joinExpiresAt),
    endTime: utcTimestamp(interview.endTime),
    serverTime: new Date(now).toISOString(),
    durationSeconds: interview.durationMinutes * 60,
    remainingSeconds: interview.endTime
      ? Math.max(0, Math.ceil((new Date(interview.endTime).getTime() - now) / 1000))
      : null,
    question: question ? {
      questionNumber: question.questionIndex,
      questionType: question.questionType,
      questionText: question.questionText,
    } : null,
    overallScore: interview.overallScore,
    feedbackSummary: interview.evaluationStatus === 'completed' ? interview.feedbackSummary : null,
  };
};

class MockInterviewService {
  constructor({
    Interview = MockInterview,
    Message = InterviewMessage,
    ResumeModel = Resume,
    ProfileModel = StudentProfile,
    ai = interviewAiService,
    invalidateRecommendations = () => candidateMatchingService.invalidateAllPublishedJobs(),
  } = {}) {
    this.Interview = Interview;
    this.Message = Message;
    this.ResumeModel = ResumeModel;
    this.ProfileModel = ProfileModel;
    this.ai = ai;
    this.invalidateRecommendations = invalidateRecommendations;
  }

  async createSession({ studentId, resumeId, targetRole, category, difficulty, durationMinutes, title }) {
    const profile = await this.ProfileModel.findOne({ userId: studentId });
    let resume = null;
    if (resumeId) {
      resume = await this.ResumeModel.findOne({ _id: resumeId, studentId, isActive: true });
      if (!resume) throw serviceError('RESUME_NOT_FOUND', 'Active resume not found.', 404);
      if (!resume.confirmedAt || resume.parsingStatus !== 'completed' || !resume.parsedData) {
        throw serviceError('RESUME_NOT_CONFIRMED', 'Confirm the active resume before starting an interview.', 409);
      }
    } else {
      resume = await this.ResumeModel.findOne({
        studentId,
        isActive: true,
        confirmedAt: { $ne: null },
        parsingStatus: 'completed',
      });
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
        resumeId: resume?._id || null,
        title: title || `${targetRole} Mock Interview`,
        targetRole,
        category,
        difficulty,
        interviewContext: candidateContext(profile, resume),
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
    const messageFields = 'questionIndex questionType questionText userAnswer answeredAt';
    const fields = interview.evaluationStatus === 'completed' ? `${messageFields} evaluation` : messageFields;
    const messages = await this.Message.find({ interviewId: interview._id })
      .sort({ questionIndex: 1 })
      .select(fields);
    return {
      ...toPublicSession(interview),
      conversationHistory: messages,
    };
  }

  async getReport({ interviewId, studentId }) {
    const interview = await this.findOwned(interviewId, studentId);
    const messages = await this.Message.find({ interviewId: interview._id })
      .sort({ questionIndex: 1 })
      .select('questionIndex questionType questionText userAnswer answeredAt evaluation');
    const session = toPublicSession(interview);
    return {
      id: session.id,
      title: session.title,
      targetRole: session.targetRole,
      category: session.category,
      difficulty: session.difficulty,
      completionStatus: interview.currentState,
      completionReason: interview.completionReason || null,
      evaluationStatus: interview.evaluationStatus,
      evaluationAttempts: interview.evaluationAttempts || 0,
      durationMinutes: interview.durationMinutes,
      durationSeconds: interview.durationMinutes * 60,
      elapsedSeconds: interview.elapsedSeconds ?? (interview.startedAt
        ? Math.max(0, Math.floor(((interview.endedAt || new Date()) - interview.startedAt) / 1000))
        : 0),
      startedAt: utcTimestamp(interview.startedAt),
      endTime: utcTimestamp(interview.endTime),
      endedAt: utcTimestamp(interview.endedAt),
      completedAt: utcTimestamp(interview.completedAt),
      questionsAsked: messages.length,
      questionsAnswered: interview.questionsAnswered,
      questions: messages.map((message) => ({
        questionNumber: message.questionIndex,
        questionType: message.questionType,
        questionText: message.questionText,
        answer: message.userAnswer,
        answeredAt: utcTimestamp(message.answeredAt),
        evaluation: interview.evaluationStatus === 'completed' ? message.evaluation : null,
      })),
      overallScore: interview.evaluationStatus === 'completed' ? interview.overallScore : null,
      feedback: interview.evaluationStatus === 'completed' ? interview.feedbackSummary : null,
    };
  }

  async getHistory({ studentId, page = 1, limit = 20 }) {
    const safePage = Number.isInteger(Number(page)) ? Math.max(1, Number(page)) : 1;
    const safeLimit = Number.isInteger(Number(limit)) ? Math.min(100, Math.max(1, Number(limit))) : 20;
    const [interviews, total] = await Promise.all([
      this.Interview.find({ studentId })
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .select('title targetRole category difficulty durationMinutes questionsAnswered totalQuestions currentState sessionStatus evaluationStatus completionReason overallScore createdAt completedAt'),
      this.Interview.countDocuments({ studentId }),
    ]);
    return {
      items: interviews.map((interview) => ({
        id: interview._id.toString(),
        title: interview.title,
        targetRole: interview.targetRole,
        category: interview.category,
        difficulty: interview.difficulty,
        durationMinutes: interview.durationMinutes,
        questionsAnswered: interview.questionsAnswered,
        totalQuestions: interview.totalQuestions,
        completionStatus: interview.currentState,
        sessionStatus: interview.sessionStatus,
        evaluationStatus: interview.evaluationStatus,
        completionReason: interview.completionReason || null,
        overallScore: interview.evaluationStatus === 'completed' ? interview.overallScore : null,
        createdAt: utcTimestamp(interview.createdAt),
        completedAt: utcTimestamp(interview.completedAt),
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        pages: Math.ceil(total / safeLimit),
      },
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

  async start({ interviewId, studentId, onStarted, onQuestionDelta }) {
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
    return this.ensureCurrentQuestion(interview, { onQuestionDelta });
  }

  async findCurrentQuestion(interview) {
    if (!interview.currentQuestionNumber) return null;
    return this.Message.findOne({
      interviewId: interview._id,
      questionIndex: interview.currentQuestionNumber,
    });
  }

  async recoverStaleProcessing(interview, staleBefore = new Date(Date.now() - PROCESSING_STALE_MS)) {
    if (interview.currentState !== 'processing'
      || (interview.processingStartedAt && new Date(interview.processingStartedAt) > staleBefore)) return false;

    const current = await this.findCurrentQuestion(interview);
    const hasAnswer = Boolean(current?.userAnswer);
    const isLastQuestion = hasAnswer && interview.currentQuestionNumber >= interview.totalQuestions;
    const recovered = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'processing',
        processingStartedAt: interview.processingStartedAt || null,
      },
      {
        $set: {
          currentState: isLastQuestion ? 'completing' : 'waiting',
          currentQuestionNumber: hasAnswer && !isLastQuestion
            ? interview.currentQuestionNumber + 1
            : interview.currentQuestionNumber,
          processingStartedAt: null,
          ...(isLastQuestion ? {
            evaluationStatus: 'pending',
            completionReason: 'questions_complete',
            endedAt: new Date(),
          } : {}),
        },
        ...(hasAnswer ? { $inc: { questionsAnswered: 1 } } : {}),
      },
      { new: true }
    );
    return Boolean(recovered);
  }

  async waitForProcessing(interview, onQuestionDelta) {
    const deadline = Date.now() + PROCESSING_WAIT_MS;
    while (Date.now() < deadline) {
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'completing') return this.completeInterview(latest);
      if (latest.currentState === 'completed' || latest.currentState === 'expired') {
        return toPublicSession(latest);
      }
      if (this.hasExpired(latest)) {
        await this.expire(latest._id);
        const afterExpiration = await this.findOwned(latest._id, latest.studentId);
        if (afterExpiration.currentState === 'completing') return this.completeInterview(afterExpiration);
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      if (latest.currentState === 'processing') {
        await this.recoverStaleProcessing(latest);
        const afterRecovery = await this.findOwned(interview._id, interview.studentId);
        if (afterRecovery.currentState !== 'processing') continue;
        await new Promise((resolve) => setTimeout(resolve, 200));
        continue;
      }
      if (latest.currentState === 'waiting') return this.ensureCurrentQuestion(latest, { onQuestionDelta });
      if (latest.currentState === 'completing') return this.completeInterview(latest);
      const current = await this.findCurrentQuestion(latest);
      return toPublicSession(latest, current);
    }
    throw serviceError('INTERVIEW_GENERATION_IN_PROGRESS', 'The interview is still processing. Resume shortly.', 409);
  }

  async processSavedAnswer(interview, answeredMessage, onQuestionDelta) {
    const questionNumber = answeredMessage.questionIndex;
    let finalizingTimeout = false;
    const finalizeTimedOutInterview = async () => {
      await this.expire(interview._id);
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState !== 'completing' || latest.completionReason !== 'timeout') return null;
      finalizingTimeout = true;
      return this.completeInterview(latest, { processingSettled: true });
    };
    try {
      const history = await this.Message.find({ interviewId: interview._id })
        .sort({ questionIndex: 1 })
        .select('questionIndex questionType questionText userAnswer');
      const turn = await this.ai.evaluateAnswerAndGenerateNext({
        interview,
        history,
        onQuestionDelta: onQuestionDelta
          ? (event) => onQuestionDelta({ ...event, questionNumber: questionNumber + 1 })
          : undefined,
      });

      let latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'completing' && latest.completionReason === 'timeout') {
        finalizingTimeout = true;
        return this.completeInterview(latest, { processingSettled: true });
      }
      if (this.hasExpired(latest)) {
        const completed = await finalizeTimedOutInterview();
        if (completed) return completed;
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }

      await this.Message.updateOne(
        { _id: answeredMessage._id, evaluation: null },
        { $set: { evaluation: turn.evaluation } }
      );

      if (turn.shouldFollowUp && questionNumber < interview.totalQuestions) {
        const nextQuestionNumber = questionNumber + 1;
        let nextQuestion;
        try {
          nextQuestion = await this.Message.create({
            interviewId: interview._id,
            questionIndex: nextQuestionNumber,
            questionType: turn.nextQuestion.questionType,
            questionText: turn.nextQuestion.questionText,
          });
        } catch (error) {
          if (error.code !== 11000) throw error;
          nextQuestion = await this.Message.findOne({
            interviewId: interview._id,
            questionIndex: nextQuestionNumber,
          });
        }

        const active = await this.Interview.findOneAndUpdate(
          {
            _id: interview._id,
            currentState: 'processing',
            currentQuestionNumber: questionNumber,
            sessionStatus: 'active',
            endTime: { $gt: new Date() },
          },
          {
            $set: {
              currentState: 'active',
              currentQuestionNumber: nextQuestionNumber,
              processingStartedAt: null,
            },
            $inc: { questionsAnswered: 1 },
            $addToSet: { conversationHistory: nextQuestion._id },
          },
          { new: true }
        );
        if (active) return toPublicSession(active, nextQuestion);

        latest = await this.findOwned(interview._id, interview.studentId);
        if (latest.currentState === 'completing' && latest.completionReason === 'timeout') {
          await this.Message.deleteOne({ _id: nextQuestion._id, userAnswer: null });
          finalizingTimeout = true;
          return this.completeInterview(latest, { processingSettled: true });
        }
        if (latest.currentState === 'expired' || this.hasExpired(latest)) {
          const completed = await finalizeTimedOutInterview();
          await this.Message.deleteOne({ _id: nextQuestion._id, userAnswer: null });
          if (completed) return completed;
          throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
        }
        if (latest.currentState === 'processing') {
          await this.Message.deleteOne({ _id: nextQuestion._id, userAnswer: null });
        }
        return this.waitForProcessing(latest, onQuestionDelta);
      }

      const completing = await this.Interview.findOneAndUpdate(
        {
          _id: interview._id,
          currentState: 'processing',
          currentQuestionNumber: questionNumber,
          sessionStatus: 'active',
          endTime: { $gt: new Date() },
        },
        {
          $set: {
            currentState: 'completing',
            evaluationStatus: 'pending',
            processingStartedAt: null,
            completionReason: 'questions_complete',
            endedAt: new Date(),
          },
          $inc: { questionsAnswered: 1 },
        },
        { new: true }
      );
      if (completing) return this.completeInterview(completing);
      latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'completing' && latest.completionReason === 'timeout') {
        finalizingTimeout = true;
        return this.completeInterview(latest, { processingSettled: true });
      }
      if (latest.currentState === 'expired' || this.hasExpired(latest)) {
        const completed = await finalizeTimedOutInterview();
        if (completed) return completed;
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      if (latest.currentState === 'waiting') {
        return this.ensureCurrentQuestion(latest, { onQuestionDelta });
      }
      return toPublicSession(latest, await this.findCurrentQuestion(latest));
    } catch (error) {
      if (finalizingTimeout) throw error;
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'completing' && latest.completionReason === 'timeout') {
        finalizingTimeout = true;
        return this.completeInterview(latest, { processingSettled: true });
      }
      if (latest.currentState === 'processing') {
        const isLastQuestion = questionNumber >= latest.totalQuestions;
        const reset = await this.Interview.findOneAndUpdate(
          {
            _id: latest._id,
            currentState: 'processing',
            currentQuestionNumber: questionNumber,
            sessionStatus: 'active',
          },
          {
            $set: {
              currentState: isLastQuestion ? 'completing' : 'waiting',
              ...(isLastQuestion ? {} : { currentQuestionNumber: questionNumber + 1 }),
              processingStartedAt: null,
              ...(isLastQuestion
                ? {
                  evaluationStatus: 'pending',
                  completionReason: 'questions_complete',
                  endedAt: new Date(),
                }
                : {}),
            },
            $inc: { questionsAnswered: 1 },
          },
          { new: true }
        );
        if (reset?.currentState === 'completing') return this.completeInterview(reset);
      }
      throw error;
    }
  }

  async reconcileAnsweredQuestion(interview, onQuestionDelta) {
    if (interview.currentState !== 'active') return null;
    const current = await this.findCurrentQuestion(interview);
    if (!current?.userAnswer) return null;
    const claimed = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'active',
        currentQuestionNumber: current.questionIndex,
        sessionStatus: 'active',
      },
      { $set: { currentState: 'processing', processingStartedAt: new Date() } },
      { new: true }
    );
    if (!claimed) return null;
    return this.processSavedAnswer(claimed, current, onQuestionDelta);
  }

  async ensureCurrentQuestion(interview, { onQuestionDelta } = {}) {
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    if (interview.currentState === 'completed' || interview.currentState === 'expired') {
      return toPublicSession(interview);
    }
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'completing') return this.completeInterview(latest);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    const recovered = await this.reconcileAnsweredQuestion(interview, onQuestionDelta);
    if (recovered) return recovered;
    interview = await this.findOwned(interview._id, interview.studentId);
    if (interview.currentState === 'processing') {
      return this.waitForProcessing(interview, onQuestionDelta);
    }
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
    const claimed = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'waiting',
        currentQuestionNumber: questionNumber,
        sessionStatus: 'active',
      },
      { $set: { currentState: 'processing', processingStartedAt: new Date() } },
      { new: true }
    );
    if (!claimed) {
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'processing') return this.waitForProcessing(latest, onQuestionDelta);
      return this.ensureCurrentQuestion(latest, { onQuestionDelta });
    }

    try {
      let question = await this.Message.findOne({ interviewId: interview._id, questionIndex: questionNumber });
      if (!question) {
        const history = await this.Message.find({ interviewId: interview._id })
          .sort({ questionIndex: 1 })
          .select('questionText userAnswer');
        const generated = await this.ai.generateQuestion({
          interview: claimed,
          history,
          onQuestionDelta: onQuestionDelta
            ? (event) => onQuestionDelta({ ...event, questionNumber })
            : undefined,
        });
        if (this.hasExpired(claimed)) {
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
        {
          _id: interview._id,
          currentState: 'processing',
          currentQuestionNumber: questionNumber,
          sessionStatus: 'active',
          endTime: { $gt: new Date() },
        },
        {
          $set: { currentState: 'active', processingStartedAt: null },
          $addToSet: { conversationHistory: question._id },
        },
        { new: true }
      );
      if (active) return toPublicSession(active, question);
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'expired' || this.hasExpired(latest)) {
        await this.expire(latest._id);
        await this.Message.deleteOne({ _id: question._id, userAnswer: null });
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      return this.waitForProcessing(latest, onQuestionDelta);
    } catch (error) {
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'completing' && latest.completionReason === 'timeout') {
        return this.completeInterview(latest, { processingSettled: true });
      }
      if (latest.currentState === 'processing' && latest.currentQuestionNumber === questionNumber) {
        await this.Interview.updateOne(
          { _id: latest._id, currentState: 'processing', currentQuestionNumber: questionNumber },
          { $set: { currentState: 'waiting', processingStartedAt: null } }
        );
      }
      throw error;
    }
  }

  async answer({ interviewId, studentId, questionNumber, answer, requestId, latencyMs, onQuestionDelta }) {
    if (typeof answer !== 'string' || !answer.trim() || Buffer.byteLength(answer, 'utf8') > MAX_ANSWER_BYTES) {
      throw serviceError('INVALID_INTERVIEW_ANSWER', 'Answer must contain 1 to 10000 bytes.', 400);
    }
    answer = answer.trim();
    let interview = await this.findOwned(interviewId, studentId);
    if (interview.currentState === 'completing' || interview.currentState === 'completed') {
      if (interview.completionReason === 'timeout') {
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      throw serviceError('INTERVIEW_NOT_ACTIVE', 'This interview is no longer accepting answers.', 409);
    }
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
      if (interview.currentState === 'active') {
        const recovered = await this.reconcileAnsweredQuestion(interview, onQuestionDelta);
        if (recovered) return { duplicate: true, ...recovered };
        interview = await this.findOwned(interviewId, studentId);
      }
      if (interview.currentState === 'processing') {
        return { duplicate: true, ...await this.waitForProcessing(interview, onQuestionDelta) };
      }
      return {
        duplicate: true,
        ...await this.ensureCurrentQuestionOrSnapshot(interview, onQuestionDelta),
      };
    }
    if (interview.currentState !== 'active' || interview.currentQuestionNumber !== questionNumber) {
      throw serviceError('INTERVIEW_NOT_ACTIVE', 'This is not the active interview question.', 409);
    }

    const claimed = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'active',
        currentQuestionNumber: questionNumber,
        sessionStatus: 'active',
        endTime: { $gt: new Date() },
      },
      { $set: { currentState: 'processing', processingStartedAt: new Date() } },
      { new: true }
    );
    if (!claimed) {
      const latest = await this.findOwned(interviewId, studentId);
      if (latest.currentState === 'expired' || this.hasExpired(latest)) {
        await this.expire(interview._id);
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      if (latest.currentState === 'processing') {
        await this.waitForProcessing(latest, onQuestionDelta);
        return this.answer({ interviewId, studentId, questionNumber, answer, requestId, latencyMs, onQuestionDelta });
      }
      throw serviceError('INTERVIEW_NOT_ACTIVE', 'This interview is no longer processing the submitted answer.', 409);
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
      await this.Interview.updateOne(
        {
          _id: claimed._id,
          currentState: 'processing',
          currentQuestionNumber: questionNumber,
          processingStartedAt: claimed.processingStartedAt,
        },
        { $set: { currentState: 'active', processingStartedAt: null } }
      );
      return this.answer({ interviewId, studentId, questionNumber, answer, requestId, latencyMs, onQuestionDelta });
    }
    return this.processSavedAnswer(claimed, savedAnswer, onQuestionDelta);
  }

  async ensureCurrentQuestionOrSnapshot(interview, onQuestionDelta) {
    if (interview.currentState === 'waiting') {
      return this.ensureCurrentQuestion(interview, { onQuestionDelta });
    }
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    const current = await this.findCurrentQuestion(interview);
    return toPublicSession(interview, current);
  }

  async completeInterview(interview, { processingSettled = false } = {}) {
    if (interview.currentState === 'completed') {
      return {
        ...toPublicSession(interview),
        report: await this.getReport({ interviewId: interview._id, studentId: interview.studentId }),
      };
    }
    const staleBefore = new Date(Date.now() - PROCESSING_STALE_MS);
    if (!processingSettled
      && interview.completionReason === 'timeout'
      && interview.processingStartedAt
      && new Date(interview.processingStartedAt) > staleBefore) {
      return toPublicSession(interview);
    }
    const claimed = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'completing',
        evaluationStatus: { $in: ['not_started', 'pending', 'failed'] },
        $and: [
          {
            $or: [
              { evaluationAttempts: { $lt: MAX_EVALUATION_ATTEMPTS } },
              { evaluationAttempts: { $exists: false } },
            ],
          },
          ...(processingSettled ? [] : [{
            $or: [
              { processingStartedAt: null },
              { processingStartedAt: { $lte: staleBefore } },
            ],
          }]),
        ],
      },
      {
        $set: { evaluationStatus: 'processing', processingStartedAt: new Date() },
        $inc: { evaluationAttempts: 1 },
      },
      { new: true }
    );
    if (!claimed) {
      const current = await this.findOwned(interview._id, interview.studentId);
      if (current.evaluationStatus === 'failed'
        && (current.evaluationAttempts || 0) >= MAX_EVALUATION_ATTEMPTS) {
        throw serviceError('INTERVIEW_EVALUATION_RETRY_LIMIT', 'Final evaluation retry limit reached.', 409);
      }
      if (current.currentState === 'completed') {
        return {
          ...toPublicSession(current),
          report: await this.getReport({ interviewId: current._id, studentId: current.studentId }),
        };
      }
      return toPublicSession(current);
    }

    try {
      const history = await this.Message.find({ interviewId: claimed._id })
        .sort({ questionIndex: 1 })
        .select('questionIndex questionType questionText userAnswer answeredAt');
      const evaluation = await this.ai.evaluateInterview({ interview: claimed, history });
      await Promise.all(evaluation.questionEvaluations.map((item) => this.Message.updateOne(
        { interviewId: claimed._id, questionIndex: item.questionNumber },
        {
          $set: {
            evaluation: {
              score: item.score,
              correctness: item.technicalCorrectness,
              clarity: item.clarity,
              depth: item.conceptualUnderstanding,
              conceptualUnderstanding: item.conceptualUnderstanding,
              problemSolving: item.problemSolving,
              relevance: item.relevance,
              communication: item.communication,
              confidence: item.confidence,
              confidenceEvidence: item.confidenceEvidence,
              resumeProjectKnowledge: item.resumeProjectKnowledge,
              completeness: item.completeness,
              feedback: item.feedback,
              strengths: item.strengths,
              improvements: item.improvements,
              incorrectConcepts: item.incorrectConcepts,
              topicsToStudy: item.topicsToStudy,
            },
          },
        }
      )));

      const completedAt = new Date();
      const endedAt = claimed.endedAt || completedAt;
      const elapsedSeconds = claimed.startedAt
        ? Math.max(0, Math.floor((new Date(endedAt).getTime() - new Date(claimed.startedAt).getTime()) / 1000))
        : 0;
      const completed = await this.Interview.findOneAndUpdate(
        {
          _id: claimed._id,
          currentState: 'completing',
          evaluationStatus: 'processing',
        },
        {
          $set: {
            currentState: 'completed',
            sessionStatus: 'completed',
            status: 'completed',
            evaluationStatus: 'completed',
            processingStartedAt: null,
            overallScore: evaluation.score,
            feedbackSummary: {
              strengths: evaluation.strengths,
              weaknesses: evaluation.weaknesses,
              incorrectConcepts: evaluation.incorrectConcepts,
              recommendations: evaluation.recommendations,
              topicsToStudy: evaluation.topicsToStudy,
              overallSummary: evaluation.overallSummary,
              questionEvaluations: evaluation.questionEvaluations,
            },
            completedAt,
            reportNotificationSentAt: null,
            elapsedSeconds,
            holdsStudentLock: false,
          },
        },
        { new: true }
      );
      if (completed) {
        await Promise.resolve(this.invalidateRecommendations()).catch((error) => {
          console.error('Candidate recommendation invalidation failed:', error.code || error.message);
        });
        return {
          ...toPublicSession(completed),
          report: await this.getReport({ interviewId: completed._id, studentId: completed.studentId }),
        };
      }

      const latest = await this.findOwned(claimed._id, claimed.studentId);
      if (latest.currentState === 'completed') {
        return {
          ...toPublicSession(latest),
          report: await this.getReport({ interviewId: latest._id, studentId: latest.studentId }),
        };
      }
      return toPublicSession(latest);
    } catch (error) {
      const failed = await this.Interview.updateOne(
        { _id: claimed._id, currentState: 'completing', evaluationStatus: 'processing' },
        { $set: { evaluationStatus: 'failed', processingStartedAt: null } }
      );
      if (!failed.matchedCount && !failed.modifiedCount) {
        const latest = await this.findOwned(claimed._id, claimed.studentId);
        if (latest.evaluationStatus === 'completed') {
          return {
            ...toPublicSession(latest),
            report: await this.getReport({ interviewId: latest._id, studentId: latest.studentId }),
          };
        }
        throw error;
      }
      throw error;
    }
  }

  async finish({ interviewId, studentId }) {
    let interview = await this.findOwned(interviewId, studentId);
    if (interview.currentState === 'completed') return this.completeInterview(interview);
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    if (!['active', 'waiting'].includes(interview.currentState) || !interview.questionsAnswered) {
      throw serviceError('INTERVIEW_NOT_FINISHABLE', 'Answer at least one question before finishing the interview.', 409);
    }
    const now = new Date();
    const completing = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: { $in: ['active', 'waiting'] },
        sessionStatus: 'active',
        questionsAnswered: { $gte: 1 },
        endTime: { $gt: now },
      },
      {
        $set: {
          currentState: 'completing',
          evaluationStatus: 'pending',
          completionReason: 'manual',
          processingStartedAt: null,
          endedAt: now,
        },
      },
      { new: true }
    );
    if (completing) return this.completeInterview(completing);
    interview = await this.findOwned(interviewId, studentId);
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    throw serviceError('INTERVIEW_NOT_FINISHABLE', 'This interview cannot be finished in its current state.', 409);
  }

  async resume({ interviewId, studentId, onQuestionDelta }) {
    let interview = await this.findOwned(interviewId, studentId);
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    if (terminalStates.has(interview.currentState) || interview.sessionStatus !== 'active') {
      throw serviceError('INTERVIEW_NOT_RESUMABLE', 'This interview can no longer be resumed.', 409);
    }
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    const recovered = await this.reconcileAnsweredQuestion(interview, onQuestionDelta);
    if (recovered) return recovered;
    interview = await this.findOwned(interviewId, studentId);
    if (interview.currentState === 'processing') return this.waitForProcessing(interview, onQuestionDelta);
    if (interview.currentState === 'waiting') {
      return this.ensureCurrentQuestion(interview, { onQuestionDelta });
    }
    if (interview.currentState === 'completing') return this.completeInterview(interview);
    const current = await this.findCurrentQuestion(interview);
    return toPublicSession(interview, current);
  }

  async expire(interviewId) {
    const now = new Date();
    const expiredFilter = {
      _id: interviewId,
      sessionStatus: 'active',
      currentState: { $in: expirableStates },
      $or: [
        { endTime: { $lte: now } },
        { startedAt: null, joinExpiresAt: { $lte: now } },
      ],
    };
    const due = await this.Interview.findOne(expiredFilter);
    if (!due) return null;

    if (due.startedAt) {
      const currentQuestion = due.currentState === 'processing'
        ? await this.Message.findOne({
          interviewId: due._id,
          questionIndex: due.currentQuestionNumber,
        })
        : null;
      const pendingAnswer = Boolean(currentQuestion?.userAnswer);
      const completing = await this.Interview.findOneAndUpdate(
        expiredFilter,
        {
          $set: {
            currentState: 'completing',
            evaluationStatus: 'pending',
            completionReason: 'timeout',
            endedAt: due.endTime || now,
            ...(due.currentState === 'processing' ? {} : { processingStartedAt: null }),
          },
          ...(pendingAnswer ? { $inc: { questionsAnswered: 1 } } : {}),
        },
        { new: true }
      );
      if (!completing) return null;
      if (due.currentState === 'processing') return toPublicSession(completing);
      return this.completeInterview(completing);
    }

    const expired = await this.Interview.findOneAndUpdate(
      expiredFilter,
      {
        $set: {
          currentState: 'expired',
          sessionStatus: 'expired',
          status: 'abandoned',
          evaluationStatus: 'completed',
          completionReason: 'pre_start_timeout',
          overallScore: 0,
          feedbackSummary: {
            strengths: [],
            weaknesses: [],
            incorrectConcepts: [],
            recommendations: [],
            topicsToStudy: [],
            overallSummary: 'The interview expired before it was started.',
            questionEvaluations: [],
          },
          endedAt: due.joinExpiresAt || now,
          completedAt: now,
          elapsedSeconds: 0,
          holdsStudentLock: false,
        },
      },
      { new: true }
    );
    if (expired) {
      await Promise.resolve(this.invalidateRecommendations()).catch((error) => {
        console.error('Candidate recommendation invalidation failed:', error.code || error.message);
      });
    }
    return expired ? {
      ...toPublicSession(expired),
      report: await this.getReport({ interviewId: expired._id, studentId: expired.studentId }),
    } : null;
  }

  async expireDue() {
    const now = new Date();
    const due = await this.Interview.find({
      sessionStatus: 'active',
      currentState: { $in: expirableStates },
      $or: [
        { endTime: { $lte: now } },
        { startedAt: null, joinExpiresAt: { $lte: now } },
      ],
    }).select('_id');
    const expired = [];
    for (const { _id } of due) {
      try {
        const result = await this.expire(_id);
        if (result) expired.push(result);
      } catch (error) {
        console.error(`Interview expiration finalization failed for ${_id}:`, error.message);
      }
    }
    return expired;
  }

  async recoverPending() {
    await this.expireDue();
    const staleBefore = new Date(Date.now() - PROCESSING_STALE_MS);
    const processing = await this.Interview.find({
      currentState: 'processing',
      sessionStatus: 'active',
      $or: [
        { processingStartedAt: { $lte: staleBefore } },
        { processingStartedAt: null },
      ],
    });
    for (const interview of processing) {
      await this.recoverStaleProcessing(interview, staleBefore);
    }

    await this.Interview.updateMany(
      {
        currentState: 'completing',
        evaluationStatus: 'processing',
        $or: [
          { processingStartedAt: { $lte: staleBefore } },
          { processingStartedAt: null },
        ],
      },
      { $set: { evaluationStatus: 'not_started', processingStartedAt: null } }
    );
    const pending = await this.Interview.find({
      currentState: 'completing',
      sessionStatus: 'active',
      $or: [
        { evaluationStatus: { $in: ['not_started', 'failed'] } },
        {
          evaluationStatus: 'pending',
          processingStartedAt: null,
        },
        {
          evaluationStatus: 'pending',
          processingStartedAt: { $lte: staleBefore },
        },
      ],
    });
    for (const interview of pending) {
      try {
        await this.completeInterview(interview);
      } catch (error) {
        console.error(`Interview recovery failed for ${interview._id}:`, error.message);
      }
    }
  }
}

export const mockInterviewService = new MockInterviewService();
export { MockInterviewService, toPublicSession };
export default mockInterviewService;
