const mongoose = require('mongoose');

const ROLES = ['student', 'coordinator', 'recruiter', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    password: { type: String, required: true, minlength: 60, select: false }, // bcrypt hash
    role: { type: String, enum: ROLES, required: true, default: 'student', index: true },
    phone: { type: String, trim: true },
    avatarUrl: { type: String },
    // Only for recruiters
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    isActive: { type: Boolean, default: true },
    isEmailVerified: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0, select: false }, // bump to invalidate issued JWTs
    passwordChangedAt: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1 });

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
