import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const projectReviewSchema = new Schema(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    repoUrl: {
      type: String,
      required: [true, 'Repository URL is required'],
      trim: true,
      match: [/^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/, 'Please enter a valid GitHub repository URL'],
    },
    repoName: {
      type: String,
      required: true,
      trim: true,
    },
    owner: {
      type: String,
      required: true,
      trim: true,
    },
    isPrivate: { type: Boolean, default: null },
    repoMetadata: {
      stars: { type: Number, default: 0 },
      forks: { type: Number, default: 0 },
      primaryLanguage: { type: String, default: null },
      languages: { type: Map, of: Number, default: {} },
      totalCommits: { type: Number, default: null },
      recentCommitCount: { type: Number, default: null },
      description: { type: String, default: null },
      defaultBranch: { type: String, default: null },
      createdAt: { type: Date, default: null },
      pushedAt: { type: Date, default: null },
      license: { type: String, default: null },
      archived: { type: Boolean, default: false },
      sizeKb: { type: Number, default: 0 },
    },
    githubFacts: {
      type: Schema.Types.Mixed,
      default: null,
    },
    aiReview: {
      type: Schema.Types.Mixed,
      default: null,
    },
    contextPolicy: {
      type: String,
      default: 'GitHub metadata and repository structure only; source code and README text are not sent to AI.',
    },
    scores: {
      overall: { type: Number, min: 0, max: 100, default: null },
      readme: { type: Number, min: 0, max: 100, default: null },
      structure: { type: Number, min: 0, max: 100, default: null },
      commits: { type: Number, min: 0, max: 100, default: null },
      testing: { type: Number, min: 0, max: 100, default: null },
      documentation: { type: Number, min: 0, max: 100, default: null },
    },
    detectedSkills: {
      type: [String],
      default: [],
    },
    strengths: {
      type: [String],
      default: [],
    },
    issues: {
      type: [String],
      default: [],
    },
    suggestions: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['pending', 'analyzing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for finding student reviews and checking cached repository review
projectReviewSchema.index({ studentId: 1, repoUrl: 1 });
projectReviewSchema.index({ studentId: 1, createdAt: -1 });
projectReviewSchema.index({ createdAt: 1, status: 1 });

export const ProjectReview = model('ProjectReview', projectReviewSchema);
export default ProjectReview;

