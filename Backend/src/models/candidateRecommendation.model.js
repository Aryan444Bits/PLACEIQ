import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const performanceSchema = new Schema({
  mockInterview: { type: Number, min: 0, max: 100, default: null },
  projectReview: { type: Number, min: 0, max: 100, default: null },
  codingChallenge: { type: Number, min: 0, max: 100, default: null },
  coverage: { type: [String], default: [] },
}, { _id: false });

const candidateRecommendationSchema = new Schema(
  {
    jobId: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    jobFingerprint: { type: String, required: true },
    profileFingerprint: { type: String, required: true },
    eligibilityStatus: {
      type: String,
      enum: ['eligible', 'ineligible', 'incomplete'],
      required: true,
      index: true,
    },
    eligibilityReasons: { type: [String], default: [] },
    informationGaps: { type: [String], default: [] },
    jdMatchScore: { type: Number, min: 0, max: 100, default: null },
    performanceScore: { type: Number, min: 0, max: 100, default: null },
    performanceBreakdown: { type: performanceSchema, default: () => ({}) },
    finalScore: { type: Number, min: 0, max: 100, default: null, index: true },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    relevantProjectIndexes: { type: [Number], default: [] },
    relevantExperienceIndexes: { type: [Number], default: [] },
    explanation: { type: String, maxlength: 700, default: '' },
    shortlistStatus: {
      type: String,
      enum: ['pending', 'shortlisted', 'rejected'],
      default: 'pending',
      index: true,
    },
    matchingRunId: { type: String, required: true },
  },
  { timestamps: true }
);

candidateRecommendationSchema.index({ jobId: 1, studentId: 1 }, { unique: true });
candidateRecommendationSchema.index({ jobId: 1, eligibilityStatus: 1, finalScore: -1 });
candidateRecommendationSchema.index({ jobId: 1, matchingRunId: 1 });

export const CandidateRecommendation = model('CandidateRecommendation', candidateRecommendationSchema);
export default CandidateRecommendation;
