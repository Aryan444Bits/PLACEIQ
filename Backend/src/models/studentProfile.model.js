import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const studentSkillSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['frontend', 'backend', 'database', 'devops', 'language', 'ai_ml', 'other'],
      default: 'other',
    },
    proficiency: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const educationItemSchema = new Schema(
  {
    institution: { type: String, required: true, trim: true },
    degree: { type: String, required: true, trim: true },
    fieldOfStudy: { type: String, trim: true, default: '' },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    isCurrent: { type: Boolean, default: false },
    grade: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const projectItemSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    technologies: { type: [String], default: [] },
    link: { type: String, trim: true, default: '' },
    githubUrl: { type: String, trim: true, default: '' },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
  },
  { _id: false }
);

const internshipItemSchema = new Schema(
  {
    role: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: '' },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    isCurrent: { type: Boolean, default: false },
    description: { type: String, trim: true, default: '' },
    certificateUrl: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const workExperienceItemSchema = new Schema(
  {
    role: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: '' },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    isCurrent: { type: Boolean, default: false },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const certificationItemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    issuingOrganization: { type: String, required: true, trim: true },
    issueDate: { type: Date, default: null },
    expirationDate: { type: Date, default: null },
    credentialId: { type: String, trim: true, default: '' },
    credentialUrl: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const achievementItemSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    date: { type: Date, default: null },
    awarder: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const placementOutcomeSchema = new Schema(
  {
    status: {
      type: String,
      enum: ['unplaced', 'placed', 'opted_out'],
      required: true,
    },
    driveId: { type: Schema.Types.ObjectId, ref: 'PlacementDrive', default: null },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', default: null },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const studentProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      unique: true,
      index: true,
    },
    enrollmentNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    institution: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    branch: {
      type: String,
      required: [true, 'Branch is required'],
      enum: ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'],
      uppercase: true,
      trim: true,
    },
    batch: {
      type: Number,
      required: [true, 'Graduation batch year is required'],
      min: [2000, 'Batch year must be valid'],
      max: [2100, 'Batch year must be valid'],
    },
    cgpa: {
      type: Number,
      min: [0, 'CGPA cannot be negative'],
      max: [10, 'CGPA cannot exceed 10.0'],
      default: 0,
    },
    targetRole: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    verified: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    skills: {
      type: [studentSkillSchema],
      default: [],
    },
    academicHistory: {
      tenthPercentage: { type: Number, min: 0, max: 100, default: null },
      twelfthPercentage: { type: Number, min: 0, max: 100, default: null },
      diplomaPercentage: { type: Number, min: 0, max: 100, default: null },
      activeBacklogs: { type: Number, default: 0, min: 0 },
    },
    education: {
      type: [educationItemSchema],
      default: [],
    },
    projects: {
      type: [projectItemSchema],
      default: [],
    },
    internships: {
      type: [internshipItemSchema],
      default: [],
    },
    workExperience: {
      type: [workExperienceItemSchema],
      default: [],
    },
    certifications: {
      type: [certificationItemSchema],
      default: [],
    },
    achievements: {
      type: [achievementItemSchema],
      default: [],
    },
    socialProfiles: {
      github: { type: String, trim: true, default: null },
      linkedin: { type: String, trim: true, default: null },
      leetcode: { type: String, trim: true, default: null },
      portfolio: { type: String, trim: true, default: null },
    },
    placementStatus: {
      type: String,
      enum: ['unplaced', 'placed', 'opted_out'],
      default: 'unplaced',
      index: true,
    },
    placementDriveId: {
      type: Schema.Types.ObjectId,
      ref: 'PlacementDrive',
      default: null,
      index: true,
    },
    placementJobId: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      default: null,
    },
    placementHistory: {
      type: [placementOutcomeSchema],
      default: [],
    },
    currentResumeId: {
      type: Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for coordinator filtering and skill queries
studentProfileSchema.index({ batch: 1, branch: 1, verified: 1 });
studentProfileSchema.index({ 'skills.name': 1 });
studentProfileSchema.index({ targetRole: 1, placementStatus: 1 });

export const StudentProfile = model('StudentProfile', studentProfileSchema);
export default StudentProfile;
