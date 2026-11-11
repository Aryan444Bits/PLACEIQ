const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    topic: String,
    description: String,
    type: { type: String, enum: ['study', 'practice', 'project', 'revision', 'mock_test'], default: 'study' },
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    estimatedMinutes: { type: Number, min: 0 },
    resources: [{ title: String, url: String, type: { type: String, enum: ['article', 'video', 'course', 'docs', 'practice', 'other'] } }],
  },
  { _id: true } // _id is the taskId referenced by RoadmapProgress
);

const learningRoadmapSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetRole: { type: String, required: true, trim: true },
    // Snapshot of what the roadmap was generated from
    basedOn: {
      resume: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume' },
      mockInterviews: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MockInterview' }],
      codingSubmissions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CodingSubmission' }],
    },
    skillGaps: [
      {
        skill: { type: String, required: true },
        currentLevel: { type: String, enum: ['none', 'beginner', 'intermediate', 'advanced'] },
        requiredLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced'] },
        reason: String,
      },
    ],
    weeks: [
      {
        weekNumber: { type: Number, required: true },
        goal: String,
        days: [
          {
            dayNumber: { type: Number, required: true, min: 1, max: 7 },
            focus: String,
            tasks: [taskSchema],
          },
        ],
      },
    ],
    durationWeeks: { type: Number, min: 1 },
    totalTasks: { type: Number, default: 0 },
    completedTasks: { type: Number, default: 0 }, // denormalized, updated with RoadmapProgress
    completionPercentage: { type: Number, default: 0, min: 0, max: 100 },
    status: { type: String, enum: ['generating', 'active', 'completed', 'archived', 'failed'], default: 'generating', index: true },
    version: { type: Number, default: 1 },
    generation: { model: String, generatedAt: Date, error: String },
    idempotencyKey: String,
  },
  { timestamps: true }
);

learningRoadmapSchema.index({ student: 1, status: 1, createdAt: -1 });
learningRoadmapSchema.index({ student: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('LearningRoadmap', learningRoadmapSchema);
