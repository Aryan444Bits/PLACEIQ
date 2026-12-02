import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const evaluationSchema = new Schema(
  {
    score: { type: Number, min: 0, max: 100, default: null },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    incorrectConcepts: { type: [String], default: [] },
    recommendations: { type: [String], default: [] },
    topicsToStudy: { type: [String], default: [] },
    overallSummary: { type: String, default: null },
    questionEvaluations: { type: [Schema.Types.Mixed], default: [] },
  },
  { _id: false }
);

const mockInterviewSchema = new Schema(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student ID reference is required'],
      index: true,
    },
    resumeId: {
      type: Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Interview title is required'],
      trim: true,
      maxlength: 120,
    },
    targetRole: {
      type: String,
      required: [true, 'Target role is required (e.g. Full Stack Developer)'],
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: ['technical', 'behavioral', 'mixed', 'project', 'hr'],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 5,
      max: 90,
    },
    totalQuestions: {
      type: Number,
      required: true,
      default: 5,
      min: [1, 'Must have at least 1 question'],
      max: [15, 'Cannot exceed 15 questions per session'],
    },
    questionsAnswered: {
      type: Number,
      default: 0,
      min: 0,
    },
    currentQuestionNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
    currentState: {
      type: String,
      enum: ['created', 'waiting', 'active', 'processing', 'completing', 'completed', 'expired', 'failed'],
      default: 'created',
      index: true,
    },
    processingStartedAt: {
      type: Date,
      default: null,
    },
    interviewContext: {
      type: Schema.Types.Mixed,
      default: () => ({}),
    },
    sessionStatus: {
      type: String,
      enum: ['active', 'completed', 'expired', 'failed', 'cancelled'],
      default: 'active',
      index: true,
    },
    evaluationStatus: {
      type: String,
      enum: ['not_started', 'pending', 'processing', 'completed', 'failed'],
      default: 'not_started',
    },
    evaluationAttempts: {
      type: Number,
      min: 0,
      default: 0,
    },
    completionReason: {
      type: String,
      enum: ['manual', 'timeout', 'questions_complete', 'pre_start_timeout'],
      default: null,
    },
    joinExpiresAt: {
      type: Date,
      default: null,
    },
    endTime: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    elapsedSeconds: {
      type: Number,
      min: 0,
      default: null,
    },
    conversationHistory: [{
      type: Schema.Types.ObjectId,
      ref: 'InterviewMessage',
    }],
    holdsStudentLock: {
      type: Boolean,
      default: true,
      select: false,
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'abandoned'],
      default: 'in_progress',
      index: true,
    },
    overallScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    feedbackSummary: { type: evaluationSchema, default: () => ({}) },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    reportNotificationSentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for student past interviews and status filtering
mockInterviewSchema.index({ studentId: 1, createdAt: -1 });
mockInterviewSchema.index({ studentId: 1, status: 1 });
mockInterviewSchema.index({ createdAt: 1, evaluationStatus: 1, studentId: 1 });
mockInterviewSchema.index({ currentState: 1, evaluationStatus: 1, reportNotificationSentAt: 1 });
mockInterviewSchema.index(
  { studentId: 1 },
  {
    name: 'studentId_active_lock_unique',
    unique: true,
    partialFilterExpression: { holdsStudentLock: true },
  }
);

export const MockInterview = model('MockInterview', mockInterviewSchema);
export default MockInterview;

