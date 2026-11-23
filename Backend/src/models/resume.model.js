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
      required: [true, 'Resume original file name is required'],
      trim: true,
    },
    fileUrl: {
      type: String,
      required: [true, 'Resume cloud file URL is required'],
      trim: true,
    },
    fileId: {
      type: String,
      required: [true, 'Storage file ID is required'],
      trim: true,
    },
    storedFileName: {
      type: String,
      trim: true,
      default: '',
    },
    storagePath: {
      type: String,
      trim: true,
      default: '',
    },
    fileSize: {
      type: Number,
      required: [true, 'File size in bytes is required'],
      min: [1, 'File size must be greater than zero'],
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
      enum: ['application/pdf'],
    },
    checksum: {
      type: String,
      required: [true, 'File checksum is required'],
      trim: true,
    },
    storageProvider: {
      type: String,
      default: 'imagekit',
      enum: ['imagekit', 'local', 's3', 'cloudinary'],
    },
    rawText: {
      type: String,
      select: false, // Excluded by default to prevent large payloads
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
    parsedData: {
      type: Schema.Types.Mixed,
      default: null,
    },
    parsedAt: {
      type: Date,
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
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
    uploadDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for fetching active resume and student resume history
resumeSchema.index({ studentId: 1, isActive: 1 });
resumeSchema.index({ studentId: 1, createdAt: -1 });
resumeSchema.index({ studentId: 1, checksum: 1 });

export const Resume = model('Resume', resumeSchema);
export default Resume;
