const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    file: {
      url: { type: String, required: true },
      publicId: { type: String, required: true }, // storage provider object key
      provider: { type: String, enum: ['cloudinary', 's3', 'firebase', 'other'], default: 'cloudinary' },
      originalName: String,
      mimeType: { type: String, enum: ['application/pdf'], default: 'application/pdf' },
      sizeBytes: { type: Number, max: 5 * 1024 * 1024 },
    },
    fileHash: { type: String, index: true }, // SHA-256 for duplicate-upload prevention
    extractedText: { type: String, select: false },
    extractionStatus: {
      type: String,
      enum: ['uploaded', 'text_extracted', 'structuring', 'structured', 'failed'],
      default: 'uploaded',
      index: true,
    },
    extractionError: String,
    // LLM-extracted data, validated before saving
    structuredData: {
      summary: String,
      skills: [String],
      education: [{ institution: String, degree: String, year: String, score: String }],
      projects: [{ title: String, description: String, techStack: [String] }],
      experience: [{ company: String, role: String, duration: String, description: String }],
      certifications: [String],
    },
    isConfirmedByStudent: { type: Boolean, default: false }, // roadmap uses only confirmed data
    confirmedAt: Date,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

resumeSchema.index({ student: 1, fileHash: 1 }, { unique: true, sparse: true });
resumeSchema.index({ student: 1, isActive: 1, createdAt: -1 });

module.exports = mongoose.model('Resume', resumeSchema);
