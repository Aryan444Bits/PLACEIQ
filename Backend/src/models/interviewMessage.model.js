import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const aiEvaluationSchema = new Schema(
  {
    score: {
      type: Number,
      min: 0,
      max: 10,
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

