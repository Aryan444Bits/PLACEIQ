import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const resumeSchema = new Schema(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    fileName: {
      type: String,
      required: [true, 'Resume file name is required'],
      trim: true,
    },
    fileUrl: {
      type: String,
      required: [true, 'Resume file URL or storage path is required'],
      trim: true,
    },
    fileSize: {
      type: Number,
      required: [true, 'File size in bytes is required'],
      min: 1,
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
    },
    rawText: {
      type: String,
      select: false, // Hidden by default to prevent bloated query payloads
      default: '',
    },
    parsedSkills: {
      type: [String],
      default: [],
      index: true,
    },
    parsedExperience: [
      {
        title: { type: String, trim: true },
        company: { type: String, trim: true },
        duration: { type: String, trim: true },
        description: { type: String },
      },
    ],
    parsedEducation: [
      {
        institution: { type: String, trim: true },
        degree: { type: String, trim: true },
        year: { type: String, trim: true },
        grade: { type: String, trim: true },
      },
    ],
    parsedProjects: [
      {
        title: { type: String, trim: true },
        description: { type: String },
        technologies: [String],
        link: { type: String, trim: true },
      },
    ],
    parsingStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    parsingError: {
      type: String,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to quickly find a student's active resume or latest uploaded resume
resumeSchema.index({ studentId: 1, isActive: 1 });
resumeSchema.index({ studentId: 1, createdAt: -1 });

export const Resume = model('Resume', resumeSchema);
export default Resume;

