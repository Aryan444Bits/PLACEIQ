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
    skills: [studentSkillSchema],
    academicHistory: {
      tenthPercentage: { type: Number, min: 0, max: 100, default: null },
      twelfthPercentage: { type: Number, min: 0, max: 100, default: null },
      diplomaPercentage: { type: Number, min: 0, max: 100, default: null },
      activeBacklogs: { type: Number, default: 0, min: 0 },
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

// Compound index for placement coordinator queries (e.g. batch-wise, branch-wise filtering)
studentProfileSchema.index({ batch: 1, branch: 1, verified: 1 });
studentProfileSchema.index({ 'skills.name': 1 });

export const StudentProfile = model('StudentProfile', studentProfileSchema);
export default StudentProfile;

