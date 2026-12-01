import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const comparisonSchema = new Schema({
  mode: {
    type: String,
    enum: ['exact', 'trimmed', 'numeric'],
    default: 'exact',
  },
  normalizeWhitespace: {
    type: String,
    enum: ['preserve', 'trim', 'collapse'],
    default: 'preserve',
  },
  ignoreTrailingNewline: {
    type: Boolean,
    default: false,
  },
  caseSensitive: {
    type: Boolean,
    default: true,
  },
  absoluteTolerance: {
    type: Number,
    min: 0,
    default: 0,
  },
  relativeTolerance: {
    type: Number,
    min: 0,
    default: 0,
  },
}, { _id: false });

const evaluationCaseSchema = new Schema({
  testCaseId: { type: Schema.Types.ObjectId, required: true },
  visibility: { type: String, enum: ['sample', 'public', 'hidden'], required: true },
  input: { type: String, required: true, maxlength: 10000 },
  expectedOutput: { type: String, required: true, maxlength: 10000 },
  points: { type: Number, min: 0, default: 1 },
  comparison: { type: comparisonSchema, default: () => ({}) },
  judge0Token: { type: String, default: null },
}, { _id: false });

const evaluationLimitsSchema = new Schema({
  cpuTimeLimit: { type: Number, required: true },
  wallTimeLimit: { type: Number, required: true },
  memoryLimitKb: { type: Number, required: true },
  maxOutputBytes: { type: Number, required: true },
  maxSourceCodeBytes: { type: Number, required: true },
}, { _id: false });

const testResultSchema = new Schema({
  testCaseId: { type: Schema.Types.ObjectId, required: true },
  testNumber: { type: Number, required: true, min: 1 },
  visibility: { type: String, enum: ['sample', 'public', 'hidden'], required: true },
  passed: { type: Boolean, default: false },
  runtimeMs: { type: Number, default: null },
  memoryMb: { type: Number, default: null },
  status: { type: String, required: true },
  pointsAwarded: { type: Number, default: 0, min: 0 },
}, { _id: false });

const codingSubmissionSchema = new Schema(
  {
    challengeId: {
      type: Schema.Types.ObjectId,
      ref: 'CodingChallenge',
      required: [true, 'Challenge reference is required'],
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    language: {
      type: String,
      enum: ['javascript', 'python', 'java', 'cpp'],
      required: [true, 'Programming language is required'],
    },
    code: {
      type: String,
      required: [true, 'Submitted source code is required'],
      maxlength: [200000, 'Submitted source code is too large'],
    },
    status: {
      type: String,
      enum: [
        'pending',
        'evaluating',
        'accepted',
        'wrong_answer',
        'time_limit_exceeded',
        'memory_limit_exceeded',
        'runtime_error',
        'compilation_error',
        'system_error',
      ],
      default: 'pending',
      index: true,
    },
    idempotencyKey: {
      type: String,
      default: null,
      select: false,
    },
    requestHash: {
      type: String,
      default: null,
      select: false,
    },
    countReserved: {
      type: Boolean,
      default: false,
      select: false,
    },
    evaluationCases: {
      type: [evaluationCaseSchema],
      default: [],
      select: false,
    },
    evaluationLimits: {
      type: evaluationLimitsSchema,
      select: false,
    },
    evaluationPoints: {
      type: Number,
      default: 0,
      select: false,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    workerId: {
      type: String,
      default: null,
      select: false,
    },
    workerLeaseUntil: {
      type: Date,
      default: null,
      select: false,
    },
    passedTests: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalTests: {
      type: Number,
      default: 0,
      min: 0,
    },
    runtimeMs: {
      type: Number,
      default: 0,
    },
    memoryMb: {
      type: Number,
      default: 0,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
    streak: {
      type: Number,
      default: 0,
      min: 0,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    compileOutput: {
      type: String,
      default: null,
      maxlength: 65536,
    },
    testResults: {
      type: [testResultSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

codingSubmissionSchema.index({ studentId: 1, challengeId: 1, createdAt: -1 });
codingSubmissionSchema.index({ createdAt: 1, studentId: 1 });
codingSubmissionSchema.index({ challengeId: 1, status: 1, pointsAwarded: -1, runtimeMs: 1 });
codingSubmissionSchema.index(
  { studentId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const CodingSubmission = model('CodingSubmission', codingSubmissionSchema);
export default CodingSubmission;
