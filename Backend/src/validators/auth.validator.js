const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateRegisterInput = ({ name, email, password, role }) => {
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return { isValid: false, message: 'Name must be at least 2 characters long', code: 'INVALID_NAME' };
  }

  if (!email || !EMAIL_REGEX.test(email.trim())) {
    return { isValid: false, message: 'Please provide a valid email address', code: 'INVALID_EMAIL' };
  }

  if (!password || typeof password !== 'string' || password.length < 8) {
    return { isValid: false, message: 'Password must be at least 8 characters long', code: 'WEAK_PASSWORD' };
  }

  // Prevent public admin registration
  if (role && role.toLowerCase() === 'admin') {
    return { isValid: false, message: 'Admin accounts cannot be registered publicly', code: 'ADMIN_REGISTRATION_FORBIDDEN' };
  }

  const allowedRoles = ['student', 'recruiter', 'coordinator'];
  if (role && !allowedRoles.includes(role.toLowerCase())) {
    return { isValid: false, message: `Invalid role specified. Allowed: ${allowedRoles.join(', ')}`, code: 'INVALID_ROLE' };
  }

  return { isValid: true };
};

export const validateLoginInput = ({ email, password }) => {
  if (!email || !EMAIL_REGEX.test(email.trim())) {
    return { isValid: false, message: 'Please provide a valid email address', code: 'INVALID_EMAIL' };
  }

  if (!password || typeof password !== 'string') {
    return { isValid: false, message: 'Password is required', code: 'PASSWORD_REQUIRED' };
  }

  return { isValid: true };
};

export const validateChangePasswordInput = ({ currentPassword, newPassword }) => {
  if (!currentPassword || typeof currentPassword !== 'string') {
    return { isValid: false, message: 'Current password is required', code: 'CURRENT_PASSWORD_REQUIRED' };
  }

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
    return { isValid: false, message: 'New password must be at least 8 characters long', code: 'WEAK_PASSWORD' };
  }

  if (currentPassword === newPassword) {
    return { isValid: false, message: 'New password must be different from the current password', code: 'SAME_PASSWORD' };
  }

  return { isValid: true };
};

export const validateResetPasswordInput = ({ newPassword }) => {
  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
    return { isValid: false, message: 'New password must be at least 8 characters long', code: 'WEAK_PASSWORD' };
  }

  return { isValid: true };
};

export default {
  validateRegisterInput,
  validateLoginInput,
  validateChangePasswordInput,
  validateResetPasswordInput,
};
