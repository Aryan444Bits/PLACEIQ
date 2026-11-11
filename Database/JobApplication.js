const mongoose = require('mongoose');

const STATUSES = ['applied', 'under_review', 'shortlisted', 'interview', 'selected', 'rejected', 'withdrawn'];

const jobApplicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resume: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', required: true },
    coverNote: { type: String, maxlength: 1500 },
    status: { type: String, enum: STATUSES, default: 'applied', index: true },
    currentRound: { type: Number, default: 0 },
    statusHistory: [
      {
        status: { type: String, enum: STATUSES, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        remark: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// One application per student per job (duplicate-request prevention)
jobApplicationSchema.index({ job: 1, student: 1 }, { unique: true });
jobApplicationSchema.index({ student: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('JobApplication', jobApplicationSchema);
module.exports.STATUSES = STATUSES;
