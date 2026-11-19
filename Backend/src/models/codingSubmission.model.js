import mongoose from 'mongoose';

const { Schema, model } = mongoose;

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
      ],
      default: 'pending',
      index: true,
    },
    // Evaluation results populated only by the backend sandbox service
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
    testResults: [
      {
        testNumber: { type: Number },
        passed: { type: Boolean },
        runtimeMs: { type: Number },
        status: { type: String },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Compound index for user submission history
codingSubmissionSchema.index({ studentId: 1, challengeId: 1, createdAt: -1 });

// Compound index for challenge leaderboard ranking
codingSubmissionSchema.index({ challengeId: 1, status: 1, pointsAwarded: -1, runtimeMs: 1 });

export const CodingSubmission = model('CodingSubmission', codingSubmissionSchema);
export default CodingSubmission;

