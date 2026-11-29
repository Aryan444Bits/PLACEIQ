import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const aiEvaluationSchema = new Schema(
  {
    score: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    correctness: {
      type: Number,
      min: 0,
      max: 10,
      default: null,
    },
    clarity: {
      type: Number,
      min: 0,
      max: 10,
      default: null,
    },
    depth: {
      type: Number,
      min: 0,
      max: 10,
      default: null,
    },
    conceptualUnderstanding: { type: Number, min: 0, max: 10, default: null },
    problemSolving: { type: Number, min: 0, max: 10, default: null },
    relevance: { type: Number, min: 0, max: 10, default: null },
    communication: { type: Number, min: 0, max: 10, default: null },
    confidence: { type: Number, min: 0, max: 10, default: null },
    confidenceEvidence: { type: String, default: null, maxlength: 1000 },
    resumeProjectKnowledge: { type: Number, min: 0, max: 10, default: null },
    completeness: { type: Number, min: 0, max: 10, default: null },
    incorrectConcepts: { type: [String], default: [] },
    topicsToStudy: { type: [String], default: [] },
    feedback: {
      type: String,
      default: null,
    },
    strengths: {
      type: [String],
      default: [],
    },
    improvements: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const questionEvaluationSchema = new Schema(
  {
    questionNumber: { type: Number, required: true, min: 1 },
    score: { type: Number, required: true, min: 0, max: 100 },
    technicalCorrectness: { type: Number, min: 0, max: 10 },
    conceptualUnderstanding: { type: Number, min: 0, max: 10 },
    problemSolving: { type: Number, min: 0, max: 10 },
    clarity: { type: Number, min: 0, max: 10 },
    relevance: { type: Number, min: 0, max: 10 },
    communication: { type: Number, min: 0, max: 10 },
    confidence: { type: Number, min: 0, max: 10, default: null },
    confidenceEvidence: { type: String, default: null, maxlength: 1000 },
    resumeProjectKnowledge: { type: Number, min: 0, max: 10 },
    completeness: { type: Number, min: 0, max: 10 },
    feedback: { type: String, maxlength: 1500 },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    incorrectConcepts: { type: [String], default: [] },
    topicsToStudy: { type: [String], default: [] },
  },
  { _id: false }
);

const interviewMessageSchema = new Schema(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: 'MockInterview',
      required: [true, 'Interview session reference is required'],
      index: true,
    },
    questionIndex: {
      type: Number,
      required: [true, 'Question index (1-based) is required'],
      min: 1,
    },
    questionType: {
      type: String,
      enum: ['technical', 'behavioral', 'project', 'hr'],
      default: 'technical',
    },
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },
    userAnswer: {
      type: String,
      default: null,
      trim: true,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    answerRequestId: {
      type: String,
      default: null,
      maxlength: 120,
    },
    // AI evaluation results stored separately from user input
    evaluation: {
      type: aiEvaluationSchema,
      default: null,
    },
    latencyMs: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index: guarantees strict sequential order and prevents duplicate question index per interview
interviewMessageSchema.index({ interviewId: 1, questionIndex: 1 }, { unique: true });

export const InterviewMessage = model('InterviewMessage', interviewMessageSchema);
export default InterviewMessage;

