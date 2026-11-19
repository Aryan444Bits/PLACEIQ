import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const sampleTestCaseSchema = new Schema(
  {
    input: {
      type: String,
      required: true,
    },
    expectedOutput: {
      type: String,
      required: true,
    },
    explanation: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const fullTestCaseSchema = new Schema(
  {
    input: {
      type: String,
      required: true,
    },
    expectedOutput: {
      type: String,
      required: true,
    },
    isHidden: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const codingChallengeSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Challenge title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Problem description is required'],
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: [true, 'Difficulty level is required'],
      index: true,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    starterCode: [
      {
        language: {
          type: String,
          enum: ['javascript', 'python', 'java', 'cpp'],
          required: true,
        },
        template: {
          type: String,
          required: true,
        },
      },
    ],
    timeLimitMs: {
      type: Number,
      default: 2000,
      min: 100,
      max: 10000,
    },
    memoryLimitMb: {
      type: Number,
      default: 128,
      min: 32,
      max: 512,
    },
    points: {
      type: Number,
      default: 100,
      min: 10,
    },
    // Public test cases visible to all students in problem description
    sampleTestCases: {
      type: [sampleTestCaseSchema],
      default: [],
    },
    // Complete evaluation test suite - PROTECTED: hidden by default to prevent leaking test cases
    testCases: {
      type: [fullTestCaseSchema],
      select: false,
    },
    weekNumber: {
      type: Number,
      default: null,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    deadline: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for active challenges query
codingChallengeSchema.index({ isActive: 1, weekNumber: 1 });
codingChallengeSchema.index({ difficulty: 1, isActive: 1 });

export const CodingChallenge = model('CodingChallenge', codingChallengeSchema);
export default CodingChallenge;

