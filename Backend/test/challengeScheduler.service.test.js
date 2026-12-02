import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  publishDueChallenges,
  sendChallengeDeadlineReminders,
  sendReadyInterviewReportNotifications,
} from '../src/services/challengeScheduler.service.js';

const now = new Date('2026-05-01T00:00:00.000Z');

const query = (value) => ({
  select() { return Promise.resolve(value); },
});

describe('persistent notification scheduling', () => {
  test('publishes due challenges once and only announces a successful state transition', async () => {
    const challenge = {
      _id: 'challenge-1',
      title: 'Arrays',
      slug: 'arrays',
      status: 'scheduled',
      startDate: new Date(now.getTime() - 1000),
      endDate: new Date(now.getTime() + 60000),
      isActive: false,
    };
    const challengeModel = {
      find: () => query(challenge.status === 'scheduled' ? [challenge] : []),
      async findOneAndUpdate(filter, update) {
        if (challenge.status !== filter.status) return null;
        Object.assign(challenge, update.$set);
        return challenge;
      },
      async updateMany() {
        return { modifiedCount: 0 };
      },
    };
    const announcements = [];
    const options = {
      challengeModel,
      announce: async (...args) => announcements.push(args),
    };

    const first = await publishDueChallenges(now, options);
    const second = await publishDueChallenges(now, options);

    assert.equal(first.publishedCount, 1);
    assert.equal(second.publishedCount, 0);
    assert.equal(challenge.isActive, true);
    assert.equal(announcements.length, 1);
    assert.equal(announcements[0][0]._id, 'challenge-1');
  });

  test('uses a stable key for deadline reminders and records completed report notices', async () => {
    const challenge = {
      _id: 'challenge-2',
      title: 'Graphs',
      slug: 'graphs',
      endDate: new Date(now.getTime() + 60 * 60 * 1000),
    };
    const reminders = [];
    const challengeModel = {
      find: () => query([challenge]),
    };
    await sendChallengeDeadlineReminders(now, {
      challengeModel,
      announce: async (notice) => reminders.push(notice),
    });
    await sendChallengeDeadlineReminders(now, {
      challengeModel,
      announce: async (notice) => reminders.push(notice),
    });
    assert.equal(reminders[0].dedupeKey, reminders[1].dedupeKey);

    const interview = {
      _id: 'interview-1',
      studentId: 'student-1',
      title: 'Backend interview',
      reportNotificationSentAt: null,
    };
    const interviewModel = {
      find: () => query(interview.reportNotificationSentAt ? [] : [interview]),
      async updateOne(filter, update) {
        if (interview.reportNotificationSentAt) return { modifiedCount: 0 };
        interview.reportNotificationSentAt = update.$set.reportNotificationSentAt;
        return { modifiedCount: 1 };
      },
    };
    const notices = [];
    await sendReadyInterviewReportNotifications(now, {
      interviewModel,
      notify: async (notice) => notices.push(notice),
    });
    await sendReadyInterviewReportNotifications(now, {
      interviewModel,
      notify: async (notice) => notices.push(notice),
    });
    assert.equal(notices.length, 1);
    assert.equal(notices[0].userId, 'student-1');
  });
});
