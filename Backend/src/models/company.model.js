import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const companySchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Company name is required'],
      unique: true,
      trim: true,
      maxlength: [150, 'Company name cannot exceed 150 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    website: {
      type: String,
      trim: true,
      default: null,
    },
    logoUrl: {
      type: String,
      default: null,
    },
    description: {
      type: String,
      default: null,
    },
    industry: {
      type: String,
      trim: true,
      default: 'Technology',
      index: true,
    },
    headquarters: {
      type: String,
      trim: true,
      default: null,
    },
    recruiters: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

companySchema.index({ name: 1 }, { unique: true });
companySchema.index({ isVerified: 1, createdAt: -1 });

export const Company = model('Company', companySchema);
export default Company;

