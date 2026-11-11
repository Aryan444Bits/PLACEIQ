const mongoose = require('mongoose');

const roadmapProgressSchema = new mongoose.Schema(
  {
    roadmap: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningRoadmap', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, required: true }, // _id of embedded task in LearningRoadmap
    weekNumber: { type: Number, required: true },
    dayNumber: { type: Number, required: true },
    status: { type: String, enum: ['not_started', 'in_progress', 'completed', 'skipped'], default: 'not_started' },
    completedAt: Date,
    timeSpentMinutes: { type: Number, default: 0, min: 0 },
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

roadmapProgressSchema.index({ roadmap: 1, taskId: 1 }, { unique: true });
roadmapProgressSchema.index({ student: 1, status: 1 });

module.exports = mongoose.model('RoadmapProgress', roadmapProgressSchema);
