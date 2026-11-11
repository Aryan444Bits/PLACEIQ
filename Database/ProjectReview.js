const mongoose = require('mongoose');

const projectReviewSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    repoUrl: { type: String, required: true, trim: true },
    owner: { type: String, required: true, lowercase: true },
    repoName: { type: String, required: true, lowercase: true },
    status: { type: String, enum: ['queued', 'fetching', 'analyzing', 'completed', 'failed'], default: 'queued', index: true },
    error: String,
    repoSnapshot: {
      description: String,
      defaultBranch: String,
      isPrivate: Boolean,
      stars: Number,
      forks: Number,
      languages: { type: Map, of: Number }, // bytes per language
      topics: [String],
      readmeExcerpt: { type: String, maxlength: 8000 },
      directoryStructure: [String],
      commitCount: Number,
      contributorCount: Number,
      lastCommitAt: Date,
      fetchedAt: Date,
    },
    review: {
      overview: String,
      techStack: [String],
      codeOrganization: { score: { type: Number, min: 0, max: 10 }, comments: String },
      documentationQuality: { score: { type: Number, min: 0, max: 10 }, comments: String },
      strengths: [String],
      weaknesses: [String],
      recommendations: [String],
      overallScore: { type: Number, min: 0, max: 100 },
      model: String,
      reviewedAt: Date,
    },
  },
  { timestamps: true }
);

projectReviewSchema.index({ student: 1, createdAt: -1 });
projectReviewSchema.index({ student: 1, owner: 1, repoName: 1 });

module.exports = mongoose.model('ProjectReview', projectReviewSchema);
