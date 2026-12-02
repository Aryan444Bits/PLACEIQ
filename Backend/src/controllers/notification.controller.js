import mongoose from 'mongoose';
import Notification from '../models/notification.model.js';

const sendInvalidId = (res) => res.status(400).json({
  success: false,
  error: { code: 'INVALID_NOTIFICATION_ID', message: 'A valid notification ID is required.' },
});

const pagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

export const listNotifications = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = { userId: req.user._id };
    if (req.query.isRead === 'true') filter.isRead = true;
    if (req.query.isRead === 'false') filter.isRead = false;
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .select('_id title message type link isRead readAt createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);
    return res.status(200).json({
      success: true,
      data: { notifications, unreadCount, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    return next(error);
  }
};

export const getNotificationHistory = async (req, res, next) => listNotifications(req, res, next);

export const getUnreadNotificationCount = async (req, res, next) => {
  try {
    const unreadCount = await Notification.countDocuments({ userId: req.user._id, isRead: false });
    return res.status(200).json({ success: true, data: { unreadCount } });
  } catch (error) {
    return next(error);
  }
};

export const markNotificationAsRead = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return sendInvalidId(res);
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    ).select('_id title message type link isRead readAt createdAt updatedAt');
    if (notification) return res.status(200).json({ success: true, data: { notification } });
    const existing = await Notification.findOne({ _id: req.params.id, userId: req.user._id })
      .select('_id title message type link isRead readAt createdAt updatedAt');
    if (existing) return res.status(200).json({ success: true, data: { notification: existing } });
    return res.status(404).json({
      success: false,
      error: { code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found.' },
    });
  } catch (error) {
    return next(error);
  }
};

export const markAllNotificationsAsRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.status(200).json({
      success: true,
      data: { markedCount: result.modifiedCount },
    });
  } catch (error) {
    return next(error);
  }
};
