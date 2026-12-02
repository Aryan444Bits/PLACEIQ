import { createServer } from 'node:http';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { io as createClient } from 'socket.io-client';
import { attachInterviewSockets } from '../src/socket/interviewSocket.js';
import { notificationRoomFor } from '../src/services/notification.service.js';

const interviewId = 'interview-1';
const firstQuestion = { questionNumber: 1, questionType: 'technical', questionText: 'How do you design an API?' };
const secondQuestion = { questionNumber: 2, questionType: 'behavioral', questionText: 'Tell me about a difficult project.' };

let server;
let socketServer;
let baseUrl;
let clients;
let serviceCalls;

const makeService = () => ({
  async join({ studentId }) {
    serviceCalls.push({ method: 'join', studentId });
    if (studentId !== 'student-1') {
      const error = new Error('Interview session not found.');
      error.code = 'INTERVIEW_NOT_FOUND';
      error.statusCode = 404;
      throw error;
    }
    return { id: interviewId, currentState: 'waiting', sessionStatus: 'active' };
  },
  async start({ studentId }) {
    serviceCalls.push({ method: 'start', studentId });
    const startedAt = new Date();
    return {
      id: interviewId,
      currentState: 'active',
      sessionStatus: 'active',
      startedAt: startedAt.toISOString(),
      endTime: new Date(startedAt.getTime() + 60000).toISOString(),
      durationMinutes: 1,
      durationSeconds: 60,
      question: firstQuestion,
    };
  },
  async answer({ studentId, answer }) {
    serviceCalls.push({ method: 'answer', studentId, answer });
    return {
      id: interviewId,
      currentState: 'active',
      sessionStatus: 'active',
      question: secondQuestion,
    };
  },
  async resume({ studentId }) {
    serviceCalls.push({ method: 'resume', studentId });
    if (studentId !== 'student-1') {
      const error = new Error('Interview session not found.');
      error.code = 'INTERVIEW_NOT_FOUND';
      error.statusCode = 404;
      throw error;
    }
    return {
      id: interviewId,
      currentState: 'active',
      sessionStatus: 'active',
      question: secondQuestion,
    };
  },
  async finish() {
    return { id: interviewId, currentState: 'completed', sessionStatus: 'completed' };
  },
  async expire() {
    return null;
  },
  async expireDue() {
    return [];
  },
});

const connect = (token) => new Promise((resolve, reject) => {
  const client = createClient(baseUrl, {
    auth: token ? { token } : {},
    transports: ['websocket'],
    reconnection: false,
    timeout: 2000,
  });
  clients.push(client);
  client.once('connect', () => resolve(client));
  client.once('connect_error', reject);
});

const expectAck = (socket, event, payload) => socket.emitWithAck(event, payload);

before(async () => {
  clients = [];
  serviceCalls = [];
  server = createServer();
  socketServer = attachInterviewSockets(server, {
    verify: (token) => {
      if (!['student-1', 'student-2'].includes(token)) throw new Error('Invalid token');
      return { id: token, tokenVersion: 1, iat: Math.floor(Date.now() / 1000) };
    },
    findUser: async (id) => ({
      _id: { toString: () => id },
      role: 'student',
      isActive: true,
      tokenVersion: 1,
      passwordChangedAt: null,
    }),
    service: makeService(),
  });
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  clients.forEach((client) => client.disconnect());
  await new Promise((resolve) => socketServer.close(resolve));
});

describe('authenticated interview sockets', () => {
  test('rejects unauthenticated connections', async () => {
    await assert.rejects(connect(null), (error) => {
      assert.equal(error.data.code, 'TOKEN_MISSING');
      return true;
    });
  });

  test('authorizes rooms from the JWT identity and resumes saved question state', async () => {
    const otherStudent = await connect('student-2');
    const otherStudentRoom = await socketServer.in(notificationRoomFor('student-2')).fetchSockets();
    assert.equal(otherStudentRoom.length, 1);
    assert.equal((await socketServer.in(notificationRoomFor('student-1')).fetchSockets()).length, 0);
    const denied = await expectAck(otherStudent, 'interview:join', {
      interviewId,
      userId: 'student-1',
    });
    assert.equal(denied.success, false);
    assert.equal(denied.error.code, 'INTERVIEW_NOT_FOUND');

    const student = await connect('student-1');
    assert.equal((await socketServer.in(notificationRoomFor('student-1')).fetchSockets()).length, 1);
    const joined = await expectAck(student, 'interview:join', { interviewId });
    assert.equal(joined.success, true);

    const timerEvent = new Promise((resolve) => student.once('interview:timer', resolve));
    const started = await expectAck(student, 'interview:start', { interviewId });
    assert.equal(started.data.question.questionNumber, 1);
    const timer = await timerEvent;
    assert.equal(timer.durationSeconds, 60);
    assert.equal(timer.remainingSeconds > 0, true);
    assert.equal(Number.isNaN(Date.parse(timer.startedAt)), false);
    assert.equal(Number.isNaN(Date.parse(timer.endTime)), false);
    assert.equal(Number.isNaN(Date.parse(timer.serverTime)), false);
    const answered = await expectAck(student, 'interview:answer', {
      interviewId,
      questionNumber: 1,
      answer: 'I would define the resource and status codes.',
      userId: 'student-2',
    });
    assert.equal(answered.data.question.questionNumber, 2);

    student.disconnect();
    const reconnectedStudent = await connect('student-1');
    const resumed = await expectAck(reconnectedStudent, 'interview:resume', { interviewId });
    assert.equal(resumed.success, true);
    assert.deepEqual(resumed.data.question, secondQuestion);
    assert.deepEqual(
      serviceCalls.filter(({ method }) => method === 'answer' || method === 'resume').map(({ method, studentId }) => ({ method, studentId })),
      [
        { method: 'answer', studentId: 'student-1' },
        { method: 'resume', studentId: 'student-1' },
      ]
    );

    const completedEvent = new Promise((resolve) => reconnectedStudent.once('interview:completed', resolve));
    const finished = await expectAck(reconnectedStudent, 'interview:finish', { interviewId });
    assert.equal(finished.data.currentState, 'completed');
    assert.equal((await completedEvent).currentState, 'completed');
  });
});
