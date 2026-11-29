import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const roadmapResourceSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    url: { type: String, default: null, trim: true },
    type: {
      type: String,
      enum: ['video', 'article', 'documentation', 'practice', 'project'],
      default: 'article',
    },
    source: {
      type: String,
      enum: ['verified', 'ai_suggestion'],
      default: 'ai_suggestion',
    },
  },
  { _id: false }
);

const roadmapTaskSchema = new Schema(
  {
    stepId: { type: String, required: true, trim: true },
    day: { type: Number, required: true, min: 1, max: 7 },
    title: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    skillPriority: { type: String, required: true, trim: true },
    practicalExercise: { type: String, required: true, trim: true },
    completionCriteria: { type: String, required: true, trim: true },
    estimatedMinutes: { type: Number, required: true, min: 5, max: 480 },
    resources: { type: [roadmapResourceSchema], default: [] },
  },
  { _id: false }
);

const roadmapMilestoneSchema = new Schema(
  {
    week: {
      type: Number,
      required: true,
      min: 1,
    },
    focus: {
      type: String,
      required: true,
      trim: true,
    },
    checkpoint: {
      type: String,
      required: true,
      trim: true,
    },
    weeklyGoals: {
      type: [String],
      default: [],
    },
    skillPriorities: {
      type: [String],
      default: [],
    },
    tasks: {
      type: [roadmapTaskSchema],
      default: [],
    },
    resources: {
      type: [roadmapResourceSchema],
      default: [],
    },
  },
  { _id: false }
);

const learningRoadmapSchema = new Schema(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    targetRole: {
      type: String,
      required: [true, 'Target role is required'],
      trim: true,
    },
    skillGaps: {
      type: [String],
      default: [],
    },
    learningGoals: {
      type: [String],
      default: [],
    },
    durationWeeks: {
      type: Number,
      default: 8,
      min: [1, 'Duration must be at least 1 week'],
      max: [24, 'Duration cannot exceed 24 weeks'],
    },
    hoursPerWeek: {
      type: Number,
      default: 10,
      min: [1, 'Hours per week must be at least 1'],
      max: [40, 'Hours per week cannot exceed 40'],
    },
    milestones: {
      type: [roadmapMilestoneSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'archived'],
      default: 'active',
      index: true,
    },
    generatedBy: {
      type: String,
      enum: ['ai_openrouter', 'manual'],
      default: 'ai_openrouter',
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to quickly fetch student active roadmaps
learningRoadmapSchema.index({ studentId: 1, status: 1 });
learningRoadmapSchema.index({ studentId: 1, createdAt: -1 });
learningRoadmapSchema.index(
  { studentId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);

export const LearningRoadmap = model('LearningRoadmap', learningRoadmapSchema);
export default LearningRoadmap;

