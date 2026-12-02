import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createNotification,
  deliverDueNotifications,
} from '../src/services/notification.service.js';

const userId = '111111111111111111111111';

const createNotificationModel = () => {
  const records = new Map();
  let nextId = 0;
  const matches = (record, filter) => {
    if (filter?._id && String(record._id) !== String(filter._id)) return false;
    if (filter?.userId && String(record.userId) !== String(filter.userId)) return false;
    if (filter?.dedupeKey && record.dedupeKey !== filter.dedupeKey) return false;
    if (filter?.$or) {
      return filter.$or.some((condition) => {
        if (condition.deliveryStatus === 'pending') return record.deliveryStatus === 'pending';
        if (condition.deliveryStatus === 'scheduled') {
          return record.deliveryStatus === 'scheduled' && record.scheduledFor <= condition.scheduledFor.$lte;
        }
        return record.deliveryStatus === 'processing' && record.deliveryLeaseUntil <= condition.deliveryLeaseUntil.$lte;
      });
    }
    return true;
  };
  const model = {
    records,
    async findOneAndUpdate(filter, update) {
      if (update.$setOnInsert) {
        const found = [...records.values()].find((record) => matches(record, filter));
        if (found) return found;
        const record = {
          _id: `notification-${++nextId}`,
          isRead: false,
          readAt: null,
          deliveryAttempts: 0,
          createdAt: new Date(),
          ...update.$setOnInsert,
        };
        records.set(record._id, record);
        return record;
      }
      const record = records.get(filter._id);
      if (!record || !matches(record, filter)) return null;
      Object.assign(record, update.$set);
      record.deliveryAttempts += update.$inc.deliveryAttempts;
      return record;
    },
    async updateOne(filter, update) {
      const record = records.get(filter._id);
      if (!record || record.deliveryStatus !== filter.deliveryStatus) return { modifiedCount: 0 };
      Object.assign(record, update.$set);
      Object.keys(update.$unset || {}).forEach((key) => delete record[key]);
      return { modifiedCount: 1 };
    },
    find(filter) {
      let results = [...records.values()].filter((record) => matches(record, filter));
      const query = {
        select() { return query; },
        sort() { return query; },
        limit(count) { results = results.slice(0, count); return query; },
        lean() { return Promise.resolve(results); },
      };
      return query;
    },
  };
  return model;
};

const notificationInput = {
  userId,
  title: 'Job alert',
  message: 'A new job is available.',
  type: 'job_alert',
  dedupeKey: 'job-published:job-1',
};

describe('notification persistence and delivery', () => {
  test('persists before emitting and deduplicates retries without marking read', async () => {
    const notificationModel = createNotificationModel();
    const emitted = [];
    const io = {
      to(room) {
        return {
          emit(event, payload) {
            assert.equal(notificationModel.records.has(payload._id), true);
            emitted.push({ room, event, payload });
          },
        };
      },
    };

    const first = await createNotification(notificationInput, { notificationModel, io });
    const duplicate = await createNotification(notificationInput, { notificationModel, io });

    assert.equal(first._id, duplicate._id);
    assert.equal(notificationModel.records.size, 1);
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].room, `user:${userId}`);
    assert.equal(emitted[0].event, 'notification:new');
    assert.equal(notificationModel.records.get(first._id).isRead, false);
  });

  test('holds scheduled notices until due and retries a failed socket delivery', async () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const notificationModel = createNotificationModel();
    const scheduledFor = new Date(now.getTime() + 1000);
    const notification = await createNotification({
      ...notificationInput,
      dedupeKey: 'scheduled:one',
      scheduledFor,
    }, { now, notificationModel, io: { to: () => ({ emit() { assert.fail('Not due yet'); } }) } });

    const early = await deliverDueNotifications({ now, notificationModel, io: {} });
    assert.equal(early.deliveredCount, 0);

    const failed = await createNotification({
      ...notificationInput,
      dedupeKey: 'job-published:job-2',
    }, {
      now,
      notificationModel,
      io: { to: () => ({ emit() { throw new Error('Socket unavailable'); } }) },
    });
    assert.equal(notificationModel.records.get(failed._id).deliveryStatus, 'pending');
    assert.equal(notificationModel.records.get(failed._id).deliveryAttempts, 1);

    const delivered = await deliverDueNotifications({
      now: scheduledFor,
      notificationModel,
      io: { to: () => ({ emit() {} }) },
    });
    assert.equal(delivered.deliveredCount, 2);
    assert.equal(notificationModel.records.get(notification._id).deliveryStatus, 'delivered');
    assert.equal(notificationModel.records.get(failed._id).deliveryStatus, 'delivered');
  });
});
