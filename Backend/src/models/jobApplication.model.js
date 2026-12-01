import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const applicationStatuses = ['applied', 'under_review', 'shortlisted', 'rejected', 'selected', 'withdrawn'];

const statusHistorySchema = new Schema(
  {
    status: {
      type: String,
      enum: applicationStatuses,
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    changedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    note: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const matchAnalysisSchema = new Schema(
  {
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    reasoning: { type: String, default: '' },
  },
  { _id: false }
);

const resumeSnapshotSchema = new Schema(
  {
    fileName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true },
    checksum: { type: String, required: true },
    capturedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const jobApplicationSchema = new Schema(
  {
    jobId: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      required: [true, 'Job reference is required'],
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student applicant reference is required'],
      index: true,
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company reference is required'],
      index: true,
    },
    resumeId: {
      type: Schema.Types.ObjectId,
      ref: 'Resume',
      required: [true, 'Resume reference used for application is required'],
    },
    resumeSnapshot: {
      type: resumeSnapshotSchema,
      required: [true, 'A snapshot of the selected resume is required'],
    },
    status: {
      type: String,
      enum: applicationStatuses,
      default: 'applied',
      index: true,
    },
    // AI-generated explainable match scoring (populated by backend service, never by client)
    matchScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    matchAnalysis: {
      type: matchAnalysisSchema,
      default: () => ({}),
    },
    // Private recruiter notes hidden from students by default
    recruiterNotes: {
      type: String,
      select: false,
      default: null,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: () => [{ status: 'applied', changedAt: new Date() }],
    },
  },
  {
    timestamps: true,
  }
);

// Compound UNIQUE index: strictly prevents multiple applications from the same student to the same job
jobApplicationSchema.index({ jobId: 1, studentId: 1 }, { unique: true });

// Compound indexes for applicant tracking and recruiter dashboard queries
jobApplicationSchema.index({ studentId: 1, createdAt: -1 });
jobApplicationSchema.index({ jobId: 1, status: 1 });
jobApplicationSchema.index({ status: 1, createdAt: -1 });
jobApplicationSchema.index({ companyId: 1, status: 1 });
jobApplicationSchema.index({ resumeId: 1 });

export const JobApplication = model('JobApplication', jobApplicationSchema);
export default JobApplication;

