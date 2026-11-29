import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const roadmapProgressSchema = new Schema(
  {
    roadmapId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningRoadmap',
      required: [true, 'Roadmap reference is required'],
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    week: {
      type: Number,
      required: [true, 'Week number is required'],
      min: 1,
    },
    stepId: {
      type: String,
      required: [true, 'Step identifier is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed'],
      default: 'pending',
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['learn', 'project', 'checkpoint', 'quiz'],
      default: 'learn',
    },
    isCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index prevents duplicate step progress entries per roadmap milestone
roadmapProgressSchema.index({ roadmapId: 1, week: 1, stepId: 1 }, { unique: true });
roadmapProgressSchema.index({ studentId: 1, isCompleted: 1 });

export const RoadmapProgress = model('RoadmapProgress', roadmapProgressSchema);
export default RoadmapProgress;

