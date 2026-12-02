import Notification from '../models/notification.model.js';
import User from '../models/user.model.js';

const DELIVERY_LEASE_MS = 60 * 1000;
const RECIPIENT_BATCH_SIZE = 250;
let socketServer = null;

export const notificationRoomFor = (userId) => `user:${userId}`;

export const setNotificationSocketServer = (io) => {
  socketServer = io;
};

const isDuplicateKeyError = (error) => error?.code === 11000;

const claimNotification = async (id, now, notificationModel) => notificationModel.findOneAndUpdate(
  {
    _id: id,
    $or: [
      { deliveryStatus: 'pending' },
      { deliveryStatus: 'scheduled', scheduledFor: { $lte: now } },
      { deliveryStatus: 'processing', deliveryLeaseUntil: { $lte: now } },
    ],
  },
  {
    $set: {
      deliveryStatus: 'processing',
      deliveryLeaseUntil: new Date(now.getTime() + DELIVERY_LEASE_MS),
    },
    $inc: { deliveryAttempts: 1 },
  },
  { new: true }
);

export const deliverNotification = async (id, {
  now = new Date(),
  notificationModel = Notification,
  io = socketServer,
} = {}) => {
  if (!io) return false;
  const notification = await claimNotification(id, now, notificationModel);
  if (!notification) return false;

  try {
    io.to(notificationRoomFor(notification.userId)).emit('notification:new', {
      _id: notification._id,
      title: notification.title,
      message: notification.message,
      type: notification.type,
      link: notification.link,
      isRead: notification.isRead,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    });
    await notificationModel.updateOne(
      { _id: notification._id, deliveryStatus: 'processing' },
      {
        $set: { deliveryStatus: 'delivered', deliveredAt: now },
        $unset: { deliveryLeaseUntil: 1, lastDeliveryError: 1 },
      }
    );
    return true;
  } catch (error) {
    console.error(`Notification socket delivery failed for ${notification._id}:`, error);
    await notificationModel.updateOne(
      { _id: notification._id, deliveryStatus: 'processing' },
      {
        $set: {
          deliveryStatus: 'pending',
          lastDeliveryError: String(error.message || error).slice(0, 500),
        },
        $unset: { deliveryLeaseUntil: 1 },
      }
    );
    return false;
  }
};

export const createNotification = async (input, {
  now = new Date(),
  notificationModel = Notification,
  io = socketServer,
} = {}) => {
  const userId = input.userId?._id || input.userId;
  const scheduledFor = input.scheduledFor ? new Date(input.scheduledFor) : null;
  const isScheduled = scheduledFor && scheduledFor > now;
  const values = {
    ...input,
    userId,
    scheduledFor,
    deliveryStatus: isScheduled ? 'scheduled' : 'pending',
  };
  let notification;

  if (input.dedupeKey) {
    try {
      notification = await notificationModel.findOneAndUpdate(
        { userId, dedupeKey: input.dedupeKey },
        { $setOnInsert: values },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      notification = await notificationModel.findOne({ userId, dedupeKey: input.dedupeKey });
      if (!notification) throw error;
    }
  } else {
    notification = await notificationModel.create(values);
  }

  if (!isScheduled && notification.deliveryStatus !== 'delivered') {
    await deliverNotification(notification._id, { now, notificationModel, io });
  }
  return notification;
};

export const notifyUsers = async (userIds, notification, options = {}) => {
  const uniqueIds = [...new Set(userIds.map((id) => String(id?._id || id)).filter(Boolean))];
  let createdCount = 0;
  const failures = [];

  for (let offset = 0; offset < uniqueIds.length; offset += RECIPIENT_BATCH_SIZE) {
    const batch = uniqueIds.slice(offset, offset + RECIPIENT_BATCH_SIZE);
    const results = await Promise.allSettled(batch.map((userId) => createNotification({
      ...notification,
      userId,
      ...(notification.dedupeKey ? { dedupeKey: notification.dedupeKey } : {}),
    }, options)));
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') createdCount += 1;
      else {
        failures.push({ userId: batch[index], error: result.reason });
        console.error(`Notification creation failed for user ${batch[index]}:`, result.reason);
      }
    });
  }
  return { createdCount, failedCount: failures.length };
};

export const notifyActiveStudents = async (notification, { userModel = User, ...options } = {}) => {
  if (userModel.db && userModel.db.readyState !== 1) {
    console.error('Could not create notifications because MongoDB is not connected.');
    return { createdCount: 0, failedCount: 1 };
  }
  const students = await userModel.find({ role: 'student', isActive: true }).select('_id').lean();
  return notifyUsers(students.map(({ _id }) => _id), notification, options);
};

export const announceChallengePublished = (challenge, options = {}) => notifyActiveStudents({
  title: 'New coding challenge',
  message: `${challenge.title} is now available.`,
  type: 'challenge_published',
  link: `/challenges/${challenge.slug}`,
  dedupeKey: `challenge-published:${challenge._id}`,
}, options);

export const deliverDueNotifications = async ({
  now = new Date(),
  notificationModel = Notification,
  io = socketServer,
  limit = 250,
} = {}) => {
  if (!io) return { attemptedCount: 0, deliveredCount: 0 };
  const due = await notificationModel.find({
    $or: [
      { deliveryStatus: 'pending' },
      { deliveryStatus: 'scheduled', scheduledFor: { $lte: now } },
      { deliveryStatus: 'processing', deliveryLeaseUntil: { $lte: now } },
    ],
  }).select('_id').sort({ scheduledFor: 1, createdAt: 1 }).limit(limit).lean();
  const results = await Promise.all(due.map(({ _id }) => deliverNotification(_id, {
    now,
    notificationModel,
    io,
  })));
  return {
    attemptedCount: due.length,
    deliveredCount: results.filter(Boolean).length,
  };
};

export default {
  createNotification,
  announceChallengePublished,
  deliverDueNotifications,
  notifyActiveStudents,
  notifyUsers,
  notificationRoomFor,
  setNotificationSocketServer,
};
