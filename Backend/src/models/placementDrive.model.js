import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const branches = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'];

const eligibilitySchema = new Schema(
  {
    minCgpa: { type: Number, min: 0, max: 10, default: 0 },
    allowedBranches: { type: [String], enum: branches, default: [] },
    allowedBatches: { type: [Number], default: [] },
    maxActiveBacklogs: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const placementDriveSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, default: '' },
    institution: { type: String, required: true, trim: true, index: true },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
      index: true,
    },
    branches: { type: [String], enum: branches, default: [] },
    batches: { type: [Number], default: [] },
    eligibilityCriteria: { type: eligibilitySchema, default: () => ({}) },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['planned', 'active', 'completed', 'cancelled'],
      default: 'planned',
      index: true,
    },
    coordinatorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

placementDriveSchema.index({ institution: 1, status: 1, startsAt: 1 });
placementDriveSchema.index({ coordinatorId: 1, institution: 1 });

export const PlacementDrive = model('PlacementDrive', placementDriveSchema);
export default PlacementDrive;
