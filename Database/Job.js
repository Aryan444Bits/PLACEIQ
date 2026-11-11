const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    drive: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementDrive' },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, maxlength: 5000 },
    jobType: { type: String, enum: ['full_time', 'internship', 'part_time', 'contract'], default: 'full_time' },
    workMode: { type: String, enum: ['onsite', 'remote', 'hybrid'], default: 'onsite' },
    locations: [String],
    salary: {
      minLPA: { type: Number, min: 0 },
      maxLPA: { type: Number, min: 0 },
      stipendPerMonth: { type: Number, min: 0 },
    },
    openings: { type: Number, default: 1, min: 1 },
    requiredSkills: [String],
    eligibility: {
      minCgpa: { type: Number, min: 0, max: 10, default: 0 },
      maxActiveBacklogs: { type: Number, min: 0, default: 0 },
      departments: [String], // empty = all
      batches: [Number], // empty = all
    },
    selectionRounds: [
      {
        name: { type: String, required: true }, // e.g. Online Test, Technical, HR
        order: { type: Number, required: true },
        scheduledAt: Date,
      },
    ],
    applicationDeadline: { type: Date, required: true, index: true },
    status: { type: String, enum: ['draft', 'open', 'closed', 'cancelled'], default: 'draft', index: true },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, applicationDeadline: 1 });
jobSchema.index({ title: 'text', description: 'text', requiredSkills: 'text' });

module.exports = mongoose.model('Job', jobSchema);
