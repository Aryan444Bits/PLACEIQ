const mongoose = require('mongoose');

const placementDriveSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    coordinator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    description: { type: String, maxlength: 3000 },
    venue: String,
    mode: { type: String, enum: ['on_campus', 'off_campus', 'virtual'], default: 'on_campus' },
    startDate: { type: Date, required: true },
    endDate: Date,
    status: { type: String, enum: ['upcoming', 'ongoing', 'completed', 'cancelled'], default: 'upcoming', index: true },
  },
  { timestamps: true }
);

placementDriveSchema.index({ startDate: 1, status: 1 });

module.exports = mongoose.model('PlacementDrive', placementDriveSchema);
