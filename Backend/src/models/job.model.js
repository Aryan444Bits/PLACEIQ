import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const eligibilitySchema = new Schema(
  {
    minCgpa: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    allowedBranches: {
      type: [String],
      enum: ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'],
      default: ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'],
    },
    allowedBatches: {
      type: [Number],
      default: [],
    },
    maxActiveBacklogs: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const salaryRangeSchema = new Schema(
  {
    min: { type: Number, min: 0 },
    max: { type: Number, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
  },
  { _id: false }
);

const jobSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company reference is required'],
      index: true,
    },
    recruiterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Posting recruiter reference is required'],
      index: true,
    },
    driveId: {
      type: Schema.Types.ObjectId,
      ref: 'PlacementDrive',
      default: null,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
    },
    jobType: {
      type: String,
      enum: ['full_time', 'part_time', 'internship', 'contract'],
      required: [true, 'Job type is required'],
    },
    workplaceType: {
      type: String,
      enum: ['on_site', 'remote', 'hybrid'],
      default: 'on_site',
    },
    location: {
      type: String,
      required: [true, 'Job location is required (or Remote)'],
      trim: true,
    },
    salaryRange: {
      type: salaryRangeSchema,
      default: null,
    },
    requiredSkills: {
      type: [String],
      required: [true, 'At least one required skill must be specified'],
      index: true,
    },
    optionalSkills: {
      type: [String],
      default: [],
    },
    eligibilityCriteria: {
      type: eligibilitySchema,
      default: () => ({}),
    },
    vacancies: {
      type: Number,
      default: 1,
      min: 1,
    },
    selectionProcess: {
      type: [String],
      default: [],
    },
    deadline: {
      type: Date,
      required: [true, 'Application deadline is required'],
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'closed', 'archived'],
      default: 'draft',
      index: true,
    },
    applicationsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    recommendationStatus: {
      type: String,
      enum: ['not_started', 'queued', 'processing', 'completed', 'failed'],
      default: 'not_started',
      index: true,
    },
    recommendationFingerprint: {
      type: String,
      default: null,
    },
    recommendationGeneration: {
      type: Number,
      default: 0,
      min: 0,
    },
    recommendationWorkerId: {
      type: String,
      default: null,
      select: false,
    },
    recommendationError: {
      type: String,
      default: null,
      select: false,
    },
    recommendationLeaseUntil: {
      type: Date,
      default: null,
      select: false,
    },
    recommendationsUpdatedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for active jobs search and company listings
jobSchema.index({ status: 1, deadline: 1 });
jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ companyId: 1, status: 1 });
jobSchema.index({ driveId: 1, status: 1 });
jobSchema.index({ requiredSkills: 1, status: 1 });
jobSchema.index({ location: 1, jobType: 1, status: 1 });
jobSchema.index({ status: 1, recommendationStatus: 1, recommendationLeaseUntil: 1 });

export const Job = model('Job', jobSchema);
export default Job;

