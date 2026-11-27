import CodingChallenge from '../models/codingChallenge.model.js';

const SCHEDULER_INTERVAL_MS = 60 * 1000;

export const publishDueChallenges = async (now = new Date()) => {
  const [published, expired] = await Promise.all([
    CodingChallenge.updateMany(
      { status: 'scheduled', startDate: { $lte: now }, $or: [{ endDate: null }, { endDate: { $gt: now } }] },
      { $set: { status: 'published', isActive: true } }
    ),
    CodingChallenge.updateMany(
      {
        status: { $in: ['published', 'scheduled'] },
        endDate: { $lte: now },
      },
      { $set: { status: 'expired', isActive: false } }
    ),
  ]);
  return {
    publishedCount: published.modifiedCount,
    expiredCount: expired.modifiedCount,
  };
};

export const startChallengeScheduler = () => {
  const timer = setInterval(() => {
    publishDueChallenges().catch((error) => {
      console.error('Challenge schedule update failed:', error);
    });
  }, SCHEDULER_INTERVAL_MS);
  timer.unref();
  return timer;
};

export default { publishDueChallenges, startChallengeScheduler };
