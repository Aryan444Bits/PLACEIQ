import mongoose from 'mongoose';
import env from '../config/env.js';
import { InterviewMessage } from '../models/interviewMessage.model.js';
import { MockInterview } from '../models/mockInterview.model.js';
import { Resume } from '../models/resume.model.js';
import { StudentProfile } from '../models/studentProfile.model.js';
import interviewAiService from './interviewAi.service.js';

const terminalStates = new Set(['completed', 'expired', 'failed']);
const expirableStates = ['created', 'waiting', 'active', 'processing', 'completing'];
const START_WINDOW_MS = 15 * 60 * 1000;
const MAX_ANSWER_BYTES = 10000;
const PROCESSING_WAIT_MS = 130000;
const PROCESSING_STALE_MS = env.OPENROUTER_TIMEOUT_MS * (env.OPENROUTER_MAX_RETRIES + 1) * 2 + 60000;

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
  constructor({
    Interview = MockInterview,
    Message = InterviewMessage,
    ResumeModel = Resume,
    ProfileModel = StudentProfile,
    ai = interviewAiService,
  } = {}) {
    this.Interview = Interview;
    this.Message = Message;
    this.ResumeModel = ResumeModel;
    this.ProfileModel = ProfileModel;
    this.ai = ai;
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
    const fields = interview.currentState === 'completed' ? `${messageFields} evaluation` : messageFields;
    const messages = await this.Message.find({ interviewId: interview._id })
      .sort({ questionIndex: 1 })
      .select(fields);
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
          ...(isLastQuestion ? { evaluationStatus: 'not_started' } : {}),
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
      if (this.hasExpired(latest)) {
        await this.expire(latest._id);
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
      await this.Message.updateOne(
        { _id: answeredMessage._id },
        { $set: { evaluation: turn.evaluation } }
      );

      if (this.hasExpired(interview)) {
        await this.expire(interview._id);
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }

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

        const latest = await this.findOwned(interview._id, interview.studentId);
        if (latest.currentState === 'expired' || this.hasExpired(latest)) {
          await this.expire(latest._id);
          await this.Message.deleteOne({ _id: nextQuestion._id, userAnswer: null });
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
            evaluationStatus: 'not_started',
            processingStartedAt: null,
          },
          $inc: { questionsAnswered: 1 },
        },
        { new: true }
      );
      if (completing) return this.completeInterview(completing);
      const latest = await this.findOwned(interview._id, interview.studentId);
      if (latest.currentState === 'expired' || this.hasExpired(latest)) {
        await this.expire(latest._id);
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      if (latest.currentState === 'waiting') {
        return this.ensureCurrentQuestion(latest, { onQuestionDelta });
      }
      return toPublicSession(latest, await this.findCurrentQuestion(latest));
    } catch (error) {
      const latest = await this.findOwned(interview._id, interview.studentId);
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
              ...(isLastQuestion ? { evaluationStatus: 'not_started' } : {}),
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
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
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
      return this.answer({ interviewId, studentId, questionNumber, answer, requestId, latencyMs, onQuestionDelta });
    }

    const claimed = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'active',
        currentQuestionNumber: questionNumber,
        sessionStatus: 'active',
      },
      { $set: { currentState: 'processing', processingStartedAt: new Date() } },
      { new: true }
    );
    if (!claimed) {
      const latest = await this.findOwned(interviewId, studentId);
      if (latest.currentState === 'processing') {
        return { duplicate: false, ...await this.waitForProcessing(latest, onQuestionDelta) };
      }
      throw serviceError('INTERVIEW_NOT_ACTIVE', 'This interview is no longer processing the submitted answer.', 409);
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

  async completeInterview(interview) {
    if (interview.currentState === 'completed') return toPublicSession(interview);
    if (this.hasExpired(interview)) {
      await this.expire(interview._id);
      throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
    }
    const claimed = await this.Interview.findOneAndUpdate(
      {
        _id: interview._id,
        currentState: 'completing',
        evaluationStatus: { $in: ['not_started', 'failed'] },
      },
      { $set: { evaluationStatus: 'processing', processingStartedAt: new Date() } },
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
      if (this.hasExpired(claimed)) {
        await this.expire(claimed._id);
        throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
      }
      const completedAt = new Date();
      const completed = await this.Interview.findOneAndUpdate(
        { _id: claimed._id, currentState: 'completing', evaluationStatus: 'processing' },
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
      if (error.code === 'INTERVIEW_EXPIRED') throw error;
      const failed = await this.Interview.updateOne(
        { _id: claimed._id, currentState: 'completing', evaluationStatus: 'processing' },
        {
          $set: {
            currentState: 'failed',
            sessionStatus: 'failed',
            status: 'abandoned',
            evaluationStatus: 'failed',
            processingStartedAt: null,
            endedAt: new Date(),
            holdsStudentLock: false,
          },
        }
      );
      if (!failed.matchedCount && !failed.modifiedCount) {
        const latest = await this.findOwned(claimed._id, claimed.studentId);
        if (latest.currentState === 'expired') {
          throw serviceError('INTERVIEW_EXPIRED', 'The interview duration has ended.', 409);
        }
        throw error;
      }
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

  async resume({ interviewId, studentId, onQuestionDelta }) {
    let interview = await this.findOwned(interviewId, studentId);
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
      evaluationStatus: { $in: ['not_started', 'failed'] },
    });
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
