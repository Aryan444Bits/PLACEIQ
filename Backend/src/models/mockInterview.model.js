import mongoose from 'mongoose';

const { Schema, model } = mongoose;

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
    targetRole: {
      type: String,
      required: [true, 'Target role is required (e.g. Full Stack Developer)'],
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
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
    feedbackSummary: {
      strengths: { type: [String], default: [] },
      weaknesses: { type: [String], default: [] },
      recommendations: { type: [String], default: [] },
      overallSummary: { type: String, default: null },
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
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

export const MockInterview = model('MockInterview', mockInterviewSchema);
export default MockInterview;

