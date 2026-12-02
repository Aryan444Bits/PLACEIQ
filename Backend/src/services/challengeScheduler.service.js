import CodingChallenge from '../models/codingChallenge.model.js';
import Notification from '../models/notification.model.js';
import User from '../models/user.model.js';
import MockInterview from '../models/mockInterview.model.js';
import {
  announceChallengePublished,
  createNotification,
  deliverDueNotifications,
  notifyActiveStudents,
} from './notification.service.js';

const SCHEDULER_INTERVAL_MS = 60 * 1000;
const DEADLINE_REMINDER_MS = 24 * 60 * 60 * 1000;
let schedulerTimer = null;
let schedulerRunning = false;

export const publishDueChallenges = async (
  now = new Date(),
  {
    challengeModel = CodingChallenge,
    announce = announceChallengePublished,
    userModel = User,
    notificationModel = Notification,
    io,
  } = {}
) => {
  const dueChallenges = await challengeModel.find({
    status: 'scheduled',
    startDate: { $lte: now },
    $or: [{ endDate: null }, { endDate: { $gt: now } }],
  }).select('_id title slug startDate endDate');

  let publishedCount = 0;
  for (const dueChallenge of dueChallenges) {
    const published = await challengeModel.findOneAndUpdate(
      { _id: dueChallenge._id, status: 'scheduled' },
      { $set: { status: 'published', isActive: true } },
      { new: true }
    );
    if (!published) continue;
    publishedCount += 1;
    await announce(published, { userModel, notificationModel, io });
  }

  const expired = await challengeModel.updateMany(
    {
      status: { $in: ['published', 'scheduled'] },
      endDate: { $lte: now },
    },
    { $set: { status: 'expired', isActive: false } }
  );
  return {
    publishedCount,
    expiredCount: expired.modifiedCount,
  };
};

export const sendChallengeDeadlineReminders = async (
  now = new Date(),
  {
    challengeModel = CodingChallenge,
    announce = notifyActiveStudents,
    userModel = User,
    notificationModel = Notification,
    io,
  } = {}
) => {
  const reminderUntil = new Date(now.getTime() + DEADLINE_REMINDER_MS);
  const challenges = await challengeModel.find({
    status: 'published',
    isActive: true,
    $or: [
      { endDate: { $gt: now, $lte: reminderUntil } },
      { endDate: null, deadline: { $gt: now, $lte: reminderUntil } },
    ],
  }).select('_id title slug endDate deadline');

  for (const challenge of challenges) {
    await announce({
      title: 'Coding challenge deadline reminder',
      message: `The deadline for ${challenge.title} is approaching.`,
      type: 'challenge_reminder',
      link: `/challenges/${challenge.slug}`,
      dedupeKey: `challenge-deadline:${challenge._id}:24h`,
    }, { userModel, notificationModel, io });
  }
  return { reminderCount: challenges.length };
};

export const sendReadyInterviewReportNotifications = async (
  now = new Date(),
  { interviewModel = MockInterview, notify = createNotification } = {}
) => {
  const readyReports = await interviewModel.find({
    currentState: 'completed',
    evaluationStatus: 'completed',
    reportNotificationSentAt: { $exists: true, $eq: null },
  }).select('_id studentId title');

  for (const interview of readyReports) {
    await notify({
      userId: interview.studentId,
      title: 'Your interview report is ready',
      message: `Your report for ${interview.title} is now available.`,
      type: 'interview_feedback',
      link: `/interviews/${interview._id}/report`,
      dedupeKey: `interview-report:${interview._id}`,
    });
    await interviewModel.updateOne(
      { _id: interview._id, reportNotificationSentAt: null },
      { $set: { reportNotificationSentAt: now } }
    );
  }
  return { notificationCount: readyReports.length };
};

const runScheduledWork = async () => {
  if (schedulerRunning) return;
  schedulerRunning = true;
  try {
    await publishDueChallenges();
    await sendChallengeDeadlineReminders();
    await sendReadyInterviewReportNotifications();
    await deliverDueNotifications();
  } catch (error) {
    console.error('Challenge and notification schedule failed:', error);
  } finally {
    schedulerRunning = false;
  }
};

export const startChallengeScheduler = () => {
  if (schedulerTimer) return schedulerTimer;
  schedulerTimer = setInterval(runScheduledWork, SCHEDULER_INTERVAL_MS);
  schedulerTimer.unref();
  void runScheduledWork();
  return schedulerTimer;
};

export const stopChallengeScheduler = () => {
  if (schedulerTimer) clearInterval(schedulerTimer);
  schedulerTimer = null;
};

export default {
  publishDueChallenges,
  sendChallengeDeadlineReminders,
  sendReadyInterviewReportNotifications,
  startChallengeScheduler,
  stopChallengeScheduler,
};
