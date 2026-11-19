import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const notificationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient user reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
    },
    type: {
      type: String,
      enum: [
        'job_alert',
        'application_update',
        'drive_announcement',
        'interview_feedback',
        'challenge_reminder',
        'system',
      ],
      required: true,
    },
    link: {
      type: String,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for user inbox queries (unread first, latest first)
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

// Automatic retention policy: TTL index purges notifications after 90 days (7,776,000 seconds)
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

export const Notification = model('Notification', notificationSchema);
export default Notification;

