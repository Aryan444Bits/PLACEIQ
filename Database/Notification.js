const mongoose = require('mongoose');

const TYPES = [
  'job_posted',
  'application_status',
  'new_application',
  'challenge_published',
  'challenge_deadline',
  'interview_report',
  'roadmap_update',
  'drive_announcement',
  'system',
];

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: TYPES, required: true },
    title: { type: String, required: true, maxlength: 150 },
    message: { type: String, required: true, maxlength: 500 },
    link: String, // frontend route to open
    refModel: { type: String, enum: ['Job', 'JobApplication', 'CodingChallenge', 'MockInterview', 'LearningRoadmap', 'PlacementDrive'] },
    refId: { type: mongoose.Schema.Types.ObjectId },
    isRead: { type: Boolean, default: false },
    readAt: Date,
    dedupeKey: String, // prevents duplicate reminders from cron re-runs
    expiresAt: { type: Date, default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, dedupeKey: 1 }, { unique: true, sparse: true });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL cleanup

module.exports = mongoose.model('Notification', notificationSchema);
module.exports.TYPES = TYPES;
