// Centralized UI-label <-> backend-value enum maps

export const DRIVE_STATUS = {
  PLANNED: 'planned',
  ACTIVE: 'active',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

export const DRIVE_STATUS_LABELS = {
  planned: 'Planned',
  active: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const DRIVE_STATUS_TO_VALUE = {
  planned: 'planned',
  Planned: 'planned',
  upcoming: 'planned',
  Upcoming: 'planned',
  'Starting Tomorrow': 'planned',
  active: 'active',
  Active: 'active',
  ongoing: 'active',
  Ongoing: 'active',
  evaluation: 'active',
  Evaluation: 'active',
  completed: 'completed',
  Completed: 'completed',
  cancelled: 'cancelled',
  Cancelled: 'cancelled',
  canceled: 'cancelled',
  Canceled: 'cancelled',
};

export const CHALLENGE_DIFFICULTY = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
};

export const CHALLENGE_DIFFICULTY_LABELS = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const CHALLENGE_DIFFICULTY_TO_VALUE = {
  easy: 'easy',
  Easy: 'easy',
  EASY: 'easy',
  medium: 'medium',
  Medium: 'medium',
  MEDIUM: 'medium',
  hard: 'hard',
  Hard: 'hard',
  HARD: 'hard',
};

export const JOB_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  CLOSED: 'closed',
};

export const JOB_STATUS_LABELS = {
  draft: 'Draft',
  published: 'Published',
  closed: 'Closed',
};

export const JOB_STATUS_TO_VALUE = {
  draft: 'draft',
  Draft: 'draft',
  published: 'published',
  Published: 'published',
  active: 'published',
  Active: 'published',
  closed: 'closed',
  Closed: 'closed',
};

export const APPLICATION_STATUS = {
  APPLIED: 'applied',
  UNDER_REVIEW: 'under_review',
  SHORTLISTED: 'shortlisted',
  INTERVIEWING: 'interviewing',
  SELECTED: 'selected',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
};

export const APPLICATION_STATUS_LABELS = {
  applied: 'Applied',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interviewing: 'Interviewing',
  selected: 'Selected',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export const APPLICATION_STATUS_TO_VALUE = {
  applied: 'applied',
  Applied: 'applied',
  under_review: 'under_review',
  'Under Review': 'under_review',
  shortlisted: 'shortlisted',
  Shortlisted: 'shortlisted',
  interviewing: 'interviewing',
  Interviewing: 'interviewing',
  selected: 'selected',
  Selected: 'selected',
  hired: 'selected',
  Hired: 'selected',
  rejected: 'rejected',
  Rejected: 'rejected',
  withdrawn: 'withdrawn',
  Withdrawn: 'withdrawn',
};

/**
 * Resolves a UI label or backend value using the provided enum map.
 * @param {Record<string, string>} map
 * @param {string|null|undefined} value
 * @param {string} [fallback]
 * @returns {string|undefined}
 */
export function toBackendEnum(map, value, fallback) {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  const trimmed = value.trim();
  return map[trimmed] ?? map[trimmed.toLowerCase()] ?? fallback;
}
