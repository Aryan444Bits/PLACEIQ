import crypto from 'crypto';
import User from '../models/user.model.js';
import StudentProfile from '../models/studentProfile.model.js';
import env from '../config/env.js';
import { generateToken } from '../utils/token.js';
import {
  validateRegisterInput,
  validateLoginInput,
  validateChangePasswordInput,
  validateResetPasswordInput,
} from '../validators/auth.validator.js';

export const register = async (req, res, next) => {
  try {
    const validation = validateRegisterInput(req.body);
    if (!validation.isValid) {
      const statusCode = validation.code === 'ADMIN_REGISTRATION_FORBIDDEN' ? 403 : 400;
      return res.status(statusCode).json({
        success: false,
        error: {
          code: validation.code,
          message: validation.message,
        },
      });
    }

    const { name, email, password, role = 'student', coordinatorKey } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    const normalizedRole = role.toLowerCase();

    // Prevent privilege escalation: Admin is never publicly registerable
    if (normalizedRole === 'admin') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'ADMIN_REGISTRATION_FORBIDDEN',
          message: 'Admin accounts cannot be registered through public registration.',
        },
      });
    }

    // Protect Coordinator role: Requires a valid coordinator onboarding key
    if (normalizedRole === 'coordinator') {
      if (!env.COORDINATOR_KEY || coordinatorKey !== env.COORDINATOR_KEY) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'COORDINATOR_KEY_REQUIRED',
            message: 'Valid coordinator invitation key is required to register as a Placement Coordinator.',
          },
        });
      }
    }

    // Check duplicate email
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'DUPLICATE_EMAIL',
          message: 'An account with this email address already exists.',
        },
      });
    }

    // Create user (pre-save hook hashes password)
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: normalizedRole,
    });

    // Auto-initialize profile for students
    if (normalizedRole === 'student') {
      await StudentProfile.create({
        userId: user._id,
        branch: req.body.branch || 'CSE',
        batch: req.body.batch || new Date().getFullYear() + 1,
      });
    }

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        token,
        user,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const validation = validateLoginInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: {
          code: validation.code,
          message: validation.message,
        },
      });
    }

    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    // Find user with password hash explicitly selected
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    // Record login timestamp
    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req, res, next) => {
  try {
    // Invalidate active JWTs by incrementing user's tokenVersion
    req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
    await req.user.save();

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully. Token has been invalidated.',
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    let studentProfile = null;
    if (req.user.role === 'student') {
      studentProfile = await StudentProfile.findOne({ userId: req.user._id });
    }

    return res.status(200).json({
      success: true,
      message: 'Current user profile retrieved successfully',
      data: {
        user: req.user,
        ...(studentProfile ? { studentProfile } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const validation = validateChangePasswordInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: {
          code: validation.code,
          message: validation.message,
        },
      });
    }

    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'Current password does not match.',
        },
      });
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully. Prior tokens have been invalidated.',
      data: {
        token,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'EMAIL_REQUIRED',
          message: 'Email address is required.',
        },
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    // Consistent response to prevent user account enumeration
    if (!user || !user.isActive) {
      return res.status(200).json({
        success: true,
        message: 'If an account exists with that email, password reset instructions have been issued.',
      });
    }

    const resetToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    // In dev or test environments, return resetToken in response for verification
    const responseData = (env.isDevelopment || env.isTest)
      ? { resetToken }
      : {};

    return res.status(200).json({
      success: true,
      message: 'If an account exists with that email, password reset instructions have been issued.',
      data: responseData,
    });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const validation = validateResetPasswordInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: {
          code: validation.code,
          message: validation.message,
        },
      });
    }

    const { token } = req.params;
    const { newPassword } = req.body;

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_OR_EXPIRED_RESET_TOKEN',
          message: 'Password reset token is invalid or has expired.',
        },
      });
    }

    user.password = newPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const freshToken = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Password reset successful. You are now logged in.',
      data: {
        token: freshToken,
        user,
      },
    });
  } catch (err) {
    next(err);
  }
};

export default {
  register,
  login,
  logout,
  getMe,
  changePassword,
  forgotPassword,
  resetPassword,
};
