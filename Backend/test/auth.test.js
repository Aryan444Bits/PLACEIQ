import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import env from '../src/config/env.js';
import User from '../src/models/user.model.js';
import StudentProfile from '../src/models/studentProfile.model.js';
import { generateToken, verifyToken } from '../src/utils/token.js';
import {
  validateRegisterInput,
  validateLoginInput,
  validateChangePasswordInput,
  validateResetPasswordInput,
} from '../src/validators/auth.validator.js';
import { authenticate, authorize } from '../src/middleware/auth.middleware.js';
import {
  register,
  login,
  logout,
  getMe,
  changePassword,
  forgotPassword,
  resetPassword,
} from '../src/controllers/auth.controller.js';

describe('CareerSync AI Authentication System Tests', () => {
  const mockUser = {
    _id: '507f191e810c19729de860ea',
    id: '507f191e810c19729de860ea',
    name: 'Alice Student',
    email: 'alice@college.edu',
    role: 'student',
    isActive: true,
    tokenVersion: 0,
    passwordChangedAt: null,
    comparePassword: async (pwd) => pwd === 'CorrectPassword123',
    save: async function () { return this; },
    createPasswordResetToken: function () {
      const resetToken = 'sample-reset-token-hex-123456';
      this.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
      this.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
      return resetToken;
    },
  };

  describe('1. Input Validators & Security Rules', () => {
    test('Rejects missing or short name', () => {
      const res = validateRegisterInput({ name: 'A', email: 'alice@college.edu', password: 'Password@123' });
      assert.strictEqual(res.isValid, false);
      assert.strictEqual(res.code, 'INVALID_NAME');
    });

    test('Rejects invalid email format', () => {
      const res = validateRegisterInput({ name: 'Alice', email: 'not-an-email', password: 'Password@123' });
      assert.strictEqual(res.isValid, false);
      assert.strictEqual(res.code, 'INVALID_EMAIL');
    });

    test('Rejects weak password (less than 8 characters)', () => {
      const res = validateRegisterInput({ name: 'Alice', email: 'alice@college.edu', password: 'short' });
      assert.strictEqual(res.isValid, false);
      assert.strictEqual(res.code, 'WEAK_PASSWORD');
    });

    test('Privilege Escalation: Blocks public Admin registration attempt', () => {
      const res = validateRegisterInput({
        name: 'Attacker',
        email: 'attacker@college.edu',
        password: 'Password@123',
        role: 'admin',
      });
      assert.strictEqual(res.isValid, false);
      assert.strictEqual(res.code, 'ADMIN_REGISTRATION_FORBIDDEN');
    });

    test('Allows valid student and recruiter roles', () => {
      const s = validateRegisterInput({ name: 'Student', email: 's@college.edu', password: 'Password@123', role: 'student' });
      assert.strictEqual(s.isValid, true);
      const r = validateRegisterInput({ name: 'Recruiter', email: 'r@company.com', password: 'Password@123', role: 'recruiter' });
      assert.strictEqual(r.isValid, true);
    });

    test('Login validation checks', () => {
      assert.strictEqual(validateLoginInput({ email: '', password: '123' }).isValid, false);
      assert.strictEqual(validateLoginInput({ email: 'valid@college.edu', password: '' }).isValid, false);
      assert.strictEqual(validateLoginInput({ email: 'valid@college.edu', password: 'Password@123' }).isValid, true);
    });

    test('Password change validation checks (weak or same password rejected)', () => {
      assert.strictEqual(validateChangePasswordInput({ currentPassword: '', newPassword: 'NewPassword@123' }).isValid, false);
      const same = validateChangePasswordInput({ currentPassword: 'Password@123', newPassword: 'Password@123' });
      assert.strictEqual(same.isValid, false);
      assert.strictEqual(same.code, 'SAME_PASSWORD');
      assert.strictEqual(validateChangePasswordInput({ currentPassword: 'Password@123', newPassword: 'BrandNewPass#456' }).isValid, true);
    });
  });

  describe('2. JWT Generation & Verification', () => {
    test('Signs token with id, role, and tokenVersion', () => {
      const token = generateToken(mockUser);
      assert.ok(token);

      const decoded = verifyToken(token);
      assert.strictEqual(decoded.id, mockUser.id);
      assert.strictEqual(decoded.role, 'student');
      assert.strictEqual(decoded.tokenVersion, 0);
    });

    test('Detects invalid / tampered token', () => {
      assert.throws(() => verifyToken('tampered.jwt.token'), (err) => {
        assert.strictEqual(err.name, 'JsonWebTokenError');
        return true;
      });
    });

    test('Detects expired token', () => {
      const expiredToken = jwt.sign(
        { id: mockUser.id, role: 'student', tokenVersion: 0 },
        env.JWT_SECRET,
        { expiresIn: '-1s' }
      );

      assert.throws(() => verifyToken(expiredToken), (err) => {
        assert.strictEqual(err.name, 'TokenExpiredError');
        return true;
      });
    });
  });

  describe('3. Password Hashing (bcrypt)', () => {
    test('Salts and hashes passwords securely without exposing plain text', async () => {
      const plainPassword = 'SuperSecretPassword@2026';
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(plainPassword, salt);

      assert.notStrictEqual(hash, plainPassword);
      assert.ok(hash.startsWith('$2'));

      const isMatch = await bcrypt.compare(plainPassword, hash);
      assert.strictEqual(isMatch, true);

      const isWrong = await bcrypt.compare('WrongPassword', hash);
      assert.strictEqual(isWrong, false);
    });
  });

  describe('4. Authentication Middleware', () => {
    const createMockRes = () => {
      const res = {};
      res.statusCode = 200;
      res.status = function (code) {
        this.statusCode = code;
        return this;
      };
      res.json = function (payload) {
        this.data = payload;
        return this;
      };
      return res;
    };

    test('Rejects missing Authorization header (401 TOKEN_MISSING)', async () => {
      const req = { headers: {} };
      const res = createMockRes();
      let nextCalled = false;

      await authenticate(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 401);
      assert.strictEqual(res.data.error.code, 'TOKEN_MISSING');
      assert.strictEqual(nextCalled, false);
    });

    test('Rejects invalid token format (401 INVALID_TOKEN)', async () => {
      const req = { headers: { authorization: 'Bearer bad.token.here' } };
      const res = createMockRes();
      let nextCalled = false;

      await authenticate(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 401);
      assert.strictEqual(res.data.error.code, 'INVALID_TOKEN');
      assert.strictEqual(nextCalled, false);
    });

    test('Rejects expired token (401 TOKEN_EXPIRED)', async () => {
      const expiredToken = jwt.sign(
        { id: mockUser.id, role: 'student', tokenVersion: 0 },
        env.JWT_SECRET,
        { expiresIn: '-1s' }
      );
      const req = { headers: { authorization: `Bearer ${expiredToken}` } };
      const res = createMockRes();
      let nextCalled = false;

      await authenticate(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 401);
      assert.strictEqual(res.data.error.code, 'TOKEN_EXPIRED');
      assert.strictEqual(nextCalled, false);
    });

    test('Rejects invalidated token when tokenVersion has changed (e.g. after logout)', async () => {
      const validToken = generateToken({ ...mockUser, tokenVersion: 0 });

      // Stub User.findById returning user with tokenVersion 1 (logged out)
      const originalFindById = User.findById;
      User.findById = async () => ({ ...mockUser, tokenVersion: 1 });

      const req = { headers: { authorization: `Bearer ${validToken}` } };
      const res = createMockRes();
      let nextCalled = false;

      try {
        await authenticate(req, res, () => { nextCalled = true; });
        assert.strictEqual(res.statusCode, 401);
        assert.strictEqual(res.data.error.code, 'TOKEN_INVALIDATED');
        assert.strictEqual(nextCalled, false);
      } finally {
        User.findById = originalFindById;
      }
    });

    test('Attaches req.user and proceeds for valid active token', async () => {
      const validToken = generateToken(mockUser);

      const originalFindById = User.findById;
      User.findById = async () => ({ ...mockUser });

      const req = { headers: { authorization: `Bearer ${validToken}` } };
      const res = createMockRes();
      let nextCalled = false;

      try {
        await authenticate(req, res, () => { nextCalled = true; });
        assert.strictEqual(nextCalled, true);
        assert.strictEqual(req.user.email, mockUser.email);
      } finally {
        User.findById = originalFindById;
      }
    });
  });

  describe('5. Role-Based Authorization Middleware', () => {
    const createMockRes = () => {
      const res = {};
      res.status = function (code) { this.statusCode = code; return this; };
      res.json = function (payload) { this.data = payload; return this; };
      return res;
    };

    test('Blocks student from admin-only route (403 FORBIDDEN)', () => {
      const req = { user: { role: 'student' } };
      const res = createMockRes();
      let nextCalled = false;

      const adminGuard = authorize('admin');
      adminGuard(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 403);
      assert.strictEqual(res.data.error.code, 'FORBIDDEN');
      assert.strictEqual(nextCalled, false);
    });

    test('Blocks recruiter from coordinator-only route (403 FORBIDDEN)', () => {
      const req = { user: { role: 'recruiter' } };
      const res = createMockRes();
      let nextCalled = false;

      const coordGuard = authorize('coordinator');
      coordGuard(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 403);
      assert.strictEqual(res.data.error.code, 'FORBIDDEN');
      assert.strictEqual(nextCalled, false);
    });

    test('Allows admin user on admin route', () => {
      const req = { user: { role: 'admin' } };
      const res = createMockRes();
      let nextCalled = false;

      const adminGuard = authorize('admin');
      adminGuard(req, res, () => { nextCalled = true; });

      assert.strictEqual(nextCalled, true);
    });

    test('Allows coordinator or admin on multi-role route', () => {
      const req = { user: { role: 'coordinator' } };
      const res = createMockRes();
      let nextCalled = false;

      const guard = authorize('coordinator', 'admin');
      guard(req, res, () => { nextCalled = true; });

      assert.strictEqual(nextCalled, true);
    });
  });

  describe('6. Controller Logic & Security Protections', () => {
    const createMockRes = () => {
      const res = {};
      res.status = function (code) { this.statusCode = code; return this; };
      res.json = function (payload) { this.data = payload; return this; };
      return res;
    };

    test('Register rejects public Admin registration attempt (403)', async () => {
      const req = {
        body: {
          name: 'Hacker',
          email: 'hacker@college.edu',
          password: 'Password@123',
          role: 'admin',
        },
      };
      const res = createMockRes();

      await register(req, res, () => {});

      assert.strictEqual(res.statusCode, 403);
      assert.strictEqual(res.data.error.code, 'ADMIN_REGISTRATION_FORBIDDEN');
    });

    test('Register coordinator rejects if coordinatorKey is invalid or missing (403)', async () => {
      const req = {
        body: {
          name: 'Jane Coord',
          email: 'jane@college.edu',
          password: 'Password@123',
          role: 'coordinator',
          coordinatorKey: 'wrong-key',
        },
      };
      const res = createMockRes();

      await register(req, res, () => {});

      assert.strictEqual(res.statusCode, 403);
      assert.strictEqual(res.data.error.code, 'COORDINATOR_KEY_REQUIRED');
    });

    test('Register detects duplicate email (400 DUPLICATE_EMAIL)', async () => {
      const originalFindOne = User.findOne;
      User.findOne = async () => ({ email: 'alice@college.edu' });

      const req = {
        body: {
          name: 'Alice Duplicate',
          email: 'alice@college.edu',
          password: 'Password@123',
          role: 'student',
        },
      };
      const res = createMockRes();

      try {
        await register(req, res, () => {});
        assert.strictEqual(res.statusCode, 400);
        assert.strictEqual(res.data.error.code, 'DUPLICATE_EMAIL');
      } finally {
        User.findOne = originalFindOne;
      }
    });

    test('Register student successfully creates user and student profile', async () => {
      const originalFindOne = User.findOne;
      const originalCreateUser = User.create;
      const originalCreateProfile = StudentProfile.create;

      User.findOne = async () => null;
      User.create = async (data) => ({
        ...data,
        _id: 'new-user-id-123',
        toJSON: () => ({ _id: 'new-user-id-123', name: data.name, email: data.email, role: data.role }),
      });
      let profileCreated = false;
      StudentProfile.create = async (data) => {
        profileCreated = true;
        return data;
      };

      const req = {
        body: {
          name: 'New Student',
          email: 'newstudent@college.edu',
          password: 'Password@123',
          role: 'student',
          branch: 'CSE',
          batch: 2026,
        },
      };
      const res = createMockRes();

      try {
        await register(req, res, () => {});
        assert.strictEqual(res.statusCode, 201);
        assert.strictEqual(res.data.success, true);
        assert.ok(res.data.data.token);
        assert.strictEqual(profileCreated, true, 'StudentProfile must be created for student');
      } finally {
        User.findOne = originalFindOne;
        User.create = originalCreateUser;
        StudentProfile.create = originalCreateProfile;
      }
    });

    test('Login rejects wrong credentials (401 INVALID_CREDENTIALS)', async () => {
      const originalFindOne = User.findOne;
      User.findOne = () => ({
        select: async () => ({
          ...mockUser,
          comparePassword: async () => false,
        }),
      });

      const req = {
        body: { email: 'alice@college.edu', password: 'WrongPassword999' },
      };
      const res = createMockRes();

      try {
        await login(req, res, () => {});
        assert.strictEqual(res.statusCode, 401);
        assert.strictEqual(res.data.error.code, 'INVALID_CREDENTIALS');
      } finally {
        User.findOne = originalFindOne;
      }
    });

    test('Login accepts correct credentials and returns JWT token', async () => {
      const originalFindOne = User.findOne;
      let lastLoginUpdated = false;
      User.findOne = () => ({
        select: async () => ({
          ...mockUser,
          save: async function () { lastLoginUpdated = true; return this; },
        }),
      });

      const req = {
        body: { email: 'alice@college.edu', password: 'CorrectPassword123' },
      };
      const res = createMockRes();

      try {
        await login(req, res, () => {});
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.data.success, true);
        assert.ok(res.data.data.token);
        assert.strictEqual(lastLoginUpdated, true);
      } finally {
        User.findOne = originalFindOne;
      }
    });

    test('Logout increments tokenVersion to revoke active tokens', async () => {
      let saved = false;
      const testUser = {
        ...mockUser,
        tokenVersion: 0,
        save: async function () { saved = true; return this; },
      };

      const req = { user: testUser };
      const res = createMockRes();

      await logout(req, res, () => {});

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(testUser.tokenVersion, 1);
      assert.strictEqual(saved, true);
    });

    test('Change password verifies current password and invalidates previous token', async () => {
      let saved = false;
      const testUser = {
        ...mockUser,
        tokenVersion: 0,
        comparePassword: async (pwd) => pwd === 'OldPassword@123',
        save: async function () { saved = true; return this; },
      };

      const originalFindById = User.findById;
      User.findById = () => ({
        select: async () => testUser,
      });

      const req = {
        user: testUser,
        body: {
          currentPassword: 'OldPassword@123',
          newPassword: 'BrandNewPassword#2026',
        },
      };
      const res = createMockRes();

      try {
        await changePassword(req, res, () => {});
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(testUser.password, 'BrandNewPassword#2026');
        assert.strictEqual(testUser.tokenVersion, 1);
        assert.ok(testUser.passwordChangedAt);
        assert.ok(res.data.data.token);
        assert.strictEqual(saved, true);
      } finally {
        User.findById = originalFindById;
      }
    });

    test('Forgot password & reset password flow', async () => {
      const originalFindOne = User.findOne;
      let savedUser = null;
      const testUser = {
        ...mockUser,
        save: async function () { savedUser = this; return this; },
      };

      User.findOne = async () => testUser;

      // Forgot password request
      const forgotReq = { body: { email: 'alice@college.edu' } };
      const forgotRes = createMockRes();

      await forgotPassword(forgotReq, forgotRes, () => {});
      assert.strictEqual(forgotRes.statusCode, 200);
      assert.ok(forgotRes.data.data.resetToken);

      const resetToken = forgotRes.data.data.resetToken;

      // Reset password with token
      const resetReq = {
        params: { token: resetToken },
        body: { newPassword: 'FreshPassword#999' },
      };
      const resetRes = createMockRes();

      await resetPassword(resetReq, resetRes, () => {});
      assert.strictEqual(resetRes.statusCode, 200);
      assert.strictEqual(testUser.password, 'FreshPassword#999');
      assert.strictEqual(testUser.passwordResetToken, null);
      assert.strictEqual(testUser.passwordResetExpires, null);
      assert.ok(resetRes.data.data.token);

      User.findOne = originalFindOne;
    });
  });
});
