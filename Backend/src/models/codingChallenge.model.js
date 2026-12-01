import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const testCaseSchema = new Schema({
  input: {
    type: String,
    maxlength: [10000, 'Test input cannot exceed 10000 characters'],
  },
  expectedOutput: {
    type: String,
    maxlength: [10000, 'Expected output cannot exceed 10000 characters'],
  },
  visibility: {
    type: String,
    enum: ['sample', 'public', 'hidden'],
    default: 'hidden',
    required: true,
  },
  points: {
    type: Number,
    min: 0,
    default: 1,
  },
  comparison: {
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
  },
});

const starterCodeSchema = new Schema(
  {
    language: {
      type: String,
      enum: ['javascript', 'python', 'java', 'cpp'],
      required: true,
    },
    template: {
      type: String,
      maxlength: [50000, 'Starter code cannot exceed 50000 characters'],
      default: '',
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
      required: [true, 'Challenge description is required'],
      maxlength: [10000, 'Description cannot exceed 10000 characters'],
    },
    problemStatement: {
      type: String,
      required: [true, 'Problem statement is required'],
      maxlength: [30000, 'Problem statement cannot exceed 30000 characters'],
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: [true, 'Difficulty level is required'],
      index: true,
    },
    topic: {
      type: String,
      required: [true, 'Challenge topic is required'],
      trim: true,
      maxlength: [100, 'Topic cannot exceed 100 characters'],
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    constraints: {
      type: String,
      default: '',
      maxlength: [10000, 'Constraints cannot exceed 10000 characters'],
    },
    inputFormat: {
      type: String,
      default: '',
      maxlength: [10000, 'Input format cannot exceed 10000 characters'],
    },
    outputFormat: {
      type: String,
      default: '',
      maxlength: [10000, 'Output format cannot exceed 10000 characters'],
    },
    supportedLanguages: {
      type: [String],
      enum: ['javascript', 'python', 'java', 'cpp'],
      default: ['javascript'],
      validate: {
        validator: (languages) => languages.length > 0 && new Set(languages).size === languages.length,
        message: 'Select at least one unique supported language',
      },
    },
    starterCode: {
      type: [starterCodeSchema],
      default: [],
    },
    sampleTestCases: {
      type: [testCaseSchema],
      default: [],
    },
    publicTestCases: {
      type: [testCaseSchema],
      default: [],
      select: false,
    },
    testCases: {
      type: [testCaseSchema],
      default: [],
      select: false,
    },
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
    maxSourceCodeSizeBytes: {
      type: Number,
      default: 100000,
      min: 1,
      max: 1000000,
    },
    points: {
      type: Number,
      default: 100,
      min: 1,
    },
    maxSubmissions: {
      type: Number,
      default: null,
      min: 1,
      max: 10000,
    },
    weekNumber: {
      type: Number,
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'published', 'expired'],
      default: 'draft',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: false,
      index: true,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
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

codingChallengeSchema.path('sampleTestCases').validate(
  (cases) => cases.length <= 20,
  'A challenge cannot have more than 20 sample test cases'
);
codingChallengeSchema.path('publicTestCases').validate(
  (cases) => cases.length <= 200,
  'A challenge cannot have more than 200 public test cases'
);
codingChallengeSchema.path('testCases').validate(
  (cases) => cases.length <= 200,
  'A challenge cannot have more than 200 hidden test cases'
);
codingChallengeSchema.pre('validate', function () {
  for (const group of ['sampleTestCases', 'publicTestCases', 'testCases']) {
    for (const testCase of this[group]) {
      if (typeof testCase.input !== 'string') {
        testCase.invalidate('input', 'Test input must be a string');
      }
      if (typeof testCase.expectedOutput !== 'string') {
        testCase.invalidate('expectedOutput', 'Expected output must be a string');
      }
    }
  }
  const testCaseCount = this.sampleTestCases.length + this.publicTestCases.length + this.testCases.length;
  if (testCaseCount > 200) {
    this.invalidate('testCases', 'A challenge cannot have more than 200 test cases');
  }
  const starterLanguages = this.starterCode.map(({ language }) => language);
  if (new Set(starterLanguages).size !== starterLanguages.length) {
    this.invalidate('starterCode', 'Starter code must have at most one template per language');
  }
  if (starterLanguages.some((language) => !this.supportedLanguages.includes(language))) {
    this.invalidate('starterCode', 'Starter code languages must be supported by the challenge');
  }
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate('endDate', 'End date must be later than start date');
  }
});

codingChallengeSchema.index({ isActive: 1, weekNumber: 1 });
codingChallengeSchema.index({ difficulty: 1, isActive: 1 });
codingChallengeSchema.index({ status: 1, startDate: 1, endDate: 1 });
codingChallengeSchema.index({ status: 1, isActive: 1, startDate: 1, endDate: 1 });

export const CodingChallenge = model('CodingChallenge', codingChallengeSchema);
export default CodingChallenge;
