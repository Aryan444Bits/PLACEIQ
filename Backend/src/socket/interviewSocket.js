import { Server } from 'socket.io';
import corsOptions from '../config/cors.js';
import User from '../models/user.model.js';
import { verifyToken } from '../utils/token.js';
import mockInterviewService from '../services/mockInterview.service.js';
import { notificationRoomFor } from '../services/notification.service.js';

const roomFor = (interviewId) => `interview:${interviewId}`;
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const clientError = (error) => {
  const knownCode = typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
    ? error.code
    : 'INTERVIEW_SERVICE_ERROR';
  const message = error.statusCode && error.statusCode < 500
    ? error.message
    : knownCode.startsWith('INTERVIEW_AI_') || knownCode === 'INVALID_INTERVIEW_AI_RESPONSE'
      ? error.message
      : 'The interview request could not be completed.';
  return { code: knownCode, message };
};

const socketAuthentication = (verify, findUser) => async (socket, next) => {
  const authorization = socket.handshake.headers.authorization;
  const token = socket.handshake.auth?.token
    || (authorization?.startsWith('Bearer ') ? authorization.slice(7) : null);
  if (typeof token !== 'string' || token.length === 0) {
    const error = new Error('Authentication is required.');
    error.data = { code: 'TOKEN_MISSING' };
    return next(error);
  }

  let decoded;
  try {
    decoded = verify(token);
    if (!decoded?.id) throw new Error('Invalid token.');
  } catch {
    const error = new Error('Authentication failed.');
    error.data = { code: 'INVALID_TOKEN' };
    return next(error);
  }

  let user;
  try {
    user = await findUser(decoded.id);
  } catch {
    const error = new Error('Authentication service is unavailable.');
    error.data = { code: 'AUTH_SERVICE_UNAVAILABLE' };
    return next(error);
  }
  if (!user || !user.isActive || user.role !== 'student') {
    const error = new Error('A valid student account is required.');
    error.data = { code: 'UNAUTHORIZED' };
    return next(error);
  }
  if (user.tokenVersion !== decoded.tokenVersion
    || (user.passwordChangedAt && decoded.iat < Math.floor(new Date(user.passwordChangedAt).getTime() / 1000))) {
    const error = new Error('Authentication token has been revoked.');
    error.data = { code: 'TOKEN_INVALIDATED' };
    return next(error);
  }
  socket.data.user = { id: user._id.toString(), role: user.role };
  return next();
};

const validateInterviewId = (payload) => isObject(payload)
  && typeof payload.interviewId === 'string'
  && payload.interviewId.length > 0;

const validateAnswer = (payload) => validateInterviewId(payload)
  && Number.isInteger(payload.questionNumber)
  && payload.questionNumber > 0
  && typeof payload.answer === 'string'
  && payload.answer.trim().length > 0
  && Buffer.byteLength(payload.answer, 'utf8') <= 10000
  && (payload.requestId === undefined || (typeof payload.requestId === 'string' && payload.requestId.length <= 120))
  && (payload.latencyMs === undefined || (Number.isFinite(payload.latencyMs) && payload.latencyMs >= 0));

export const attachInterviewSockets = (
  httpServer,
  {
    verify = verifyToken,
    findUser = (id) => User.findById(id),
    service = mockInterviewService,
  } = {}
) => {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOptions.origin,
      methods: corsOptions.methods,
      credentials: corsOptions.credentials,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
    maxHttpBufferSize: 1024 * 1024,
    connectionStateRecovery: {
      maxDisconnectionDuration: 120000,
      skipMiddlewares: false,
    },
  });
  const timers = new Map();
  const lastQuestionEmitted = new Map();
  io.use(socketAuthentication(verify, findUser));

  const emitRoomQuestion = (interviewId, eventName, question) => {
    if (!question || !Number.isInteger(question.questionNumber)) return;
    const previous = lastQuestionEmitted.get(interviewId) || 0;
    if (question.questionNumber <= previous) return;
    lastQuestionEmitted.set(interviewId, question.questionNumber);
    io.to(roomFor(interviewId)).emit(eventName, question);
  };

  const startTimer = (interviewId, session) => {
    const endTime = session?.endTime;
    if (!endTime || timers.has(interviewId)) return;
    const tick = async () => {
      const remainingSeconds = Math.max(0, Math.ceil((new Date(endTime).getTime() - Date.now()) / 1000));
      io.to(roomFor(interviewId)).emit('interview:timer', {
        interviewId,
        startedAt: session.startedAt || null,
        endTime: new Date(endTime).toISOString(),
        durationSeconds: session.durationSeconds || (session.durationMinutes ? session.durationMinutes * 60 : null),
        serverTime: new Date().toISOString(),
        remainingSeconds,
      });
      if (remainingSeconds > 0) return;
      clearInterval(timers.get(interviewId));
      timers.delete(interviewId);
      try {
        const expired = await service.expire(interviewId);
        if (expired) completeEvent(interviewId, expired);
      } catch (error) {
        console.error(`Interview timer failed for ${interviewId}:`, error.message);
      }
    };
    const timer = setInterval(tick, 1000);
    timer.unref();
    timers.set(interviewId, timer);
    void tick();
  };

  const completeEvent = (interviewId, result) => {
    if (result.currentState === 'completed' || result.currentState === 'expired' || result.currentState === 'failed') {
      io.to(roomFor(interviewId)).emit('interview:completed', { interviewId, ...result });
      const timer = timers.get(interviewId);
      if (timer) clearInterval(timer);
      timers.delete(interviewId);
      lastQuestionEmitted.delete(interviewId);
    }
  };

  let expirySweepRunning = false;
  const runExpirySweep = async () => {
    if (expirySweepRunning || typeof service.expireDue !== 'function') return;
    expirySweepRunning = true;
    try {
      const expired = await service.expireDue();
      expired.forEach((session) => completeEvent(session.id, session));
    } catch (error) {
      console.error('Interview expiration sweep failed:', error.message);
    } finally {
      expirySweepRunning = false;
    }
  };
  const expirySweepTimer = setInterval(runExpirySweep, 5000);
  expirySweepTimer.unref();
  void runExpirySweep();

  io.on('connection', (socket) => {
    socket.join(notificationRoomFor(socket.data.user.id));

    const requireJoinedRoom = (interviewId) => {
      if (!socket.rooms.has(roomFor(interviewId))) {
        const error = new Error('Join this interview before sending actions.');
        error.code = 'INTERVIEW_ROOM_REQUIRED';
        error.statusCode = 403;
        throw error;
      }
    };

    const register = (eventName, handler) => {
      socket.on(eventName, async (payload, acknowledge) => {
        const ack = typeof acknowledge === 'function' ? acknowledge : () => {};
        try {
          const result = await handler(payload);
          ack({ success: true, data: result });
        } catch (error) {
          const safeError = clientError(error);
          if (error.interviewState === 'failed' && error.interviewId) {
            io.to(roomFor(error.interviewId)).emit('interview:completed', {
              interviewId: error.interviewId,
              currentState: 'failed',
              sessionStatus: 'failed',
            });
          } else if (safeError.code === 'INTERVIEW_EXPIRED' && validateInterviewId(payload)) {
            let completion = {
              interviewId: payload.interviewId,
              currentState: 'expired',
              sessionStatus: 'expired',
            };
            if (typeof service.getReport === 'function') {
              try {
                const report = await service.getReport({
                  interviewId: payload.interviewId,
                  studentId: socket.data.user.id,
                });
                if (report.evaluationStatus === 'completed') {
                  completion = {
                    ...completion,
                    currentState: report.completionStatus,
                    sessionStatus: report.completionStatus === 'completed' ? 'completed' : 'expired',
                    report,
                  };
                } else {
                  completion = null;
                }
              } catch (reportError) {
                console.error(`Interview report lookup failed for ${payload.interviewId}:`, reportError.message);
                completion = null;
              }
            }
            if (completion) io.to(roomFor(payload.interviewId)).emit('interview:completed', completion);
          }
          socket.emit('interview:error', safeError);
          ack({ success: false, error: safeError });
        }
      });
    };

    register('interview:join', async (payload) => {
      if (!validateInterviewId(payload)) {
        const error = new Error('A valid interviewId is required.');
        error.code = 'INVALID_INTERVIEW_REQUEST';
        error.statusCode = 400;
        throw error;
      }
      const session = await service.join({
        interviewId: payload.interviewId,
        studentId: socket.data.user.id,
      });
      await socket.join(roomFor(payload.interviewId));
      socket.emit('interview:joined', session);
      if (session.endTime) startTimer(payload.interviewId, session);
      return session;
    });

    register('interview:start', async (payload) => {
      if (!validateInterviewId(payload)) {
        const error = new Error('A valid interviewId is required.');
        error.code = 'INVALID_INTERVIEW_REQUEST';
        error.statusCode = 400;
        throw error;
      }
      requireJoinedRoom(payload.interviewId);
      const onQuestionDelta = ({ delta, reset, questionNumber }) => io.to(roomFor(payload.interviewId)).emit('interview:question:stream', {
        interviewId: payload.interviewId,
        questionNumber,
        ...(delta ? { delta } : {}),
        ...(reset ? { reset: true } : {}),
      });
      let startedEventEmitted = false;
      const session = await service.start({
        interviewId: payload.interviewId,
        studentId: socket.data.user.id,
        onQuestionDelta,
        onStarted: (startedSession) => {
          startedEventEmitted = true;
          io.to(roomFor(payload.interviewId)).emit('interview:started', startedSession);
          startTimer(payload.interviewId, startedSession);
        },
      });
      if (!startedEventEmitted) io.to(roomFor(payload.interviewId)).emit('interview:started', session);
      if (session.currentState === 'active' && session.question) {
        emitRoomQuestion(payload.interviewId, 'interview:question', session.question);
        if (!startedEventEmitted) startTimer(payload.interviewId, session);
      }
      completeEvent(payload.interviewId, session);
      return session;
    });

    register('interview:answer', async (payload) => {
      if (!validateAnswer(payload)) {
        const error = new Error('A valid interviewId, questionNumber and answer are required.');
        error.code = 'INVALID_INTERVIEW_ANSWER';
        error.statusCode = 400;
        throw error;
      }
      requireJoinedRoom(payload.interviewId);
      const onQuestionDelta = ({ delta, reset, questionNumber }) => io.to(roomFor(payload.interviewId)).emit('interview:question:stream', {
        interviewId: payload.interviewId,
        questionNumber,
        ...(delta ? { delta } : {}),
        ...(reset ? { reset: true } : {}),
      });
      const result = await service.answer({
        interviewId: payload.interviewId,
        studentId: socket.data.user.id,
        questionNumber: payload.questionNumber,
        answer: payload.answer.trim(),
        requestId: payload.requestId,
        latencyMs: payload.latencyMs,
        onQuestionDelta,
      });
      io.to(roomFor(payload.interviewId)).emit('interview:answer_received', {
        interviewId: payload.interviewId,
        questionNumber: payload.questionNumber,
        duplicate: Boolean(result.duplicate),
      });
      if (!result.duplicate && result.question && result.question.questionNumber > payload.questionNumber) {
        emitRoomQuestion(payload.interviewId, 'interview:next_question', result.question);
      }
      if (result.endTime) startTimer(payload.interviewId, result);
      completeEvent(payload.interviewId, result);
      return result;
    });

    register('interview:finish', async (payload) => {
      if (!validateInterviewId(payload)) {
        const error = new Error('A valid interviewId is required.');
        error.code = 'INVALID_INTERVIEW_REQUEST';
        error.statusCode = 400;
        throw error;
      }
      requireJoinedRoom(payload.interviewId);
      const session = await service.finish({
        interviewId: payload.interviewId,
        studentId: socket.data.user.id,
      });
      completeEvent(payload.interviewId, session);
      return session;
    });

    register('interview:resume', async (payload) => {
      if (!validateInterviewId(payload)) {
        const error = new Error('A valid interviewId is required.');
        error.code = 'INVALID_INTERVIEW_REQUEST';
        error.statusCode = 400;
        throw error;
      }
      const onQuestionDelta = ({ delta, reset, questionNumber }) => io.to(roomFor(payload.interviewId)).emit('interview:question:stream', {
        interviewId: payload.interviewId,
        questionNumber,
        ...(delta ? { delta } : {}),
        ...(reset ? { reset: true } : {}),
      });
      const session = await service.resume({
        interviewId: payload.interviewId,
        studentId: socket.data.user.id,
        onQuestionDelta,
      });
      await socket.join(roomFor(payload.interviewId));
      socket.emit('interview:joined', session);
      if (session.question) socket.emit('interview:question', session.question);
      if (session.endTime) startTimer(payload.interviewId, session);
      completeEvent(payload.interviewId, session);
      return session;
    });

    socket.on('error', (error) => {
      socket.emit('interview:error', clientError(error));
    });

    socket.on('disconnect', () => {
      socket.data.user = null;
    });
  });

  io.on('close', () => {
    clearInterval(expirySweepTimer);
    for (const timer of timers.values()) clearInterval(timer);
    timers.clear();
    lastQuestionEmitted.clear();
  });

  return io;
};

export default attachInterviewSockets;
