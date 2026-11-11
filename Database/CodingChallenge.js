const mongoose = require('mongoose');

const SUPPORTED_LANGUAGES = ['javascript', 'python', 'java', 'cpp', 'c', 'go'];

const publicTestCaseSchema = new mongoose.Schema(
  {
    input: { type: String, default: '' },
    expectedOutput: { type: String, required: true },
    explanation: String,
  },
  { _id: false }
);

const hiddenTestCaseSchema = new mongoose.Schema(
  {
    input: { type: String, default: '' },
    expectedOutput: { type: String, required: true },
    weight: { type: Number, default: 1, min: 0 },
  },
  { _id: true }
);

const codingChallengeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, maxlength: 10000 }, // problem statement
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true, index: true },
    constraints: [String],
    inputFormat: String,
    outputFormat: String,
    tags: [String],
    supportedLanguages: {
      type: [{ type: String, enum: SUPPORTED_LANGUAGES }],
      validate: (v) => v.length > 0,
    },
    starterCode: [
      {
        language: { type: String, enum: SUPPORTED_LANGUAGES, required: true },
        code: { type: String, default: '' },
        _id: false,
      },
    ],
    sampleTestCases: [publicTestCaseSchema], // visible to students, used by Run Code
    // Hidden cases: select:false so they are never returned unless explicitly requested by the judge service
    hiddenTestCases: { type: [hiddenTestCaseSchema], select: false },
    limits: {
      timeLimitSeconds: { type: Number, default: 2, min: 1, max: 15 },
      memoryLimitMB: { type: Number, default: 256, min: 16, max: 512 },
    },
    totalPoints: { type: Number, default: 100, min: 1 },
    weekNumber: Number,
    publishAt: { type: Date, index: true }, // used by node-cron to auto-publish
    deadline: { type: Date, index: true },
    status: { type: String, enum: ['draft', 'scheduled', 'published', 'closed'], default: 'draft', index: true },
    reminderSent: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

codingChallengeSchema.index({ status: 1, deadline: 1 });

module.exports = mongoose.model('CodingChallenge', codingChallengeSchema);
module.exports.SUPPORTED_LANGUAGES = SUPPORTED_LANGUAGES;
