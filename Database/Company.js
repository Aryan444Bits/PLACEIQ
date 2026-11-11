const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 150 },
    website: { type: String, trim: true },
    industry: { type: String, trim: true },
    description: { type: String, maxlength: 3000 },
    logoUrl: { type: String },
    location: { type: String, trim: true },
    isVerified: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
