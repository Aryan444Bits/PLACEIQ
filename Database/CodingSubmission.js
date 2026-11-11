const mongoose = require('mongoose');

const VERDICTS = [
  'Pending',
  'Processing',
  'Accepted',
  'Partially Accepted',
  'Wrong Answer',
  'Compilation Error',
  'Runtime Error',
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Internal Error',
];

const testResultSchema = new mongoose.Schema(
  {
    testCaseIndex: { type: Number, required: true },
    isHidden: { type: Boolean, default: false },
    verdict: { type: String, enum: VERDICTS },
    passed: { type: Boolean, default: false },
    timeSeconds: Number,
    memoryKB: Number,
    // Output fields are stored ONLY for sample (public) cases. Never for hidden ones.
    stdout: String,
    stderr: String,
  },
  { _id: false }
);

const codingSubmissionSchema = new mongoose.Schema(
  {
    challenge: { type: mongoose.Schema.Types.ObjectId, ref: 'CodingChallenge', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    language: { type: String, required: true },
    sourceCode: { type: String, required: true, maxlength: 64 * 1024 },
    status: { type: String, enum: VERDICTS, default: 'Pending', index: true },
    testResults: [testResultSchema],
    passedCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    score: { type: Number, default: 0, min: 0 }, // calculated server-side only
    maxScore: { type: Number, default: 100 },
    executionTimeSeconds: Number,
    memoryKB: Number,
    compileOutput: String,
    provider: { type: String, enum: ['judge0', 'piston'], default: 'judge0' },
    providerTokens: [String], // Judge0 batch tokens
    retryCount: { type: Number, default: 0 },
    idempotencyKey: String,
    isBestSubmission: { type: Boolean, default: false },
    evaluatedAt: Date,
  },
  { timestamps: true }
);

codingSubmissionSchema.index({ challenge: 1, student: 1, createdAt: -1 });
codingSubmissionSchema.index({ challenge: 1, score: -1, createdAt: 1 }); // leaderboard
codingSubmissionSchema.index({ student: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('CodingSubmission', codingSubmissionSchema);
module.exports.VERDICTS = VERDICTS;
