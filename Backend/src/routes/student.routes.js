import { Router } from 'express';
import {
  getMyProfile,
  upsertMyProfile,
  uploadResume,
  getMyResume,
  downloadMyResume,
  deleteMyResume,
  listStudents,
  getStudentById,
  downloadStudentResumeById,
  verifyStudentProfile,
  assignStudentInstitution,
  updatePlacementStatus,
} from '../controllers/student.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { handleResumeUpload } from '../middleware/upload.middleware.js';
import roadmapRouter from './roadmap.routes.js';
import projectReviewRouter from './projectReview.routes.js';

const studentRouter = Router();

// ==========================================
// Student Self-Service Routes (Role: student)
// ==========================================

// Profile management
studentRouter.get('/me', authenticate, authorize('student'), getMyProfile);
studentRouter.put('/me', authenticate, authorize('student'), upsertMyProfile);

// Resume management
studentRouter.post('/me/resume', authenticate, authorize('student'), handleResumeUpload, uploadResume);
studentRouter.get('/me/resume', authenticate, authorize('student'), getMyResume);
studentRouter.get('/me/resume/download', authenticate, authorize('student'), downloadMyResume);
studentRouter.delete('/me/resume', authenticate, authorize('student'), deleteMyResume);
studentRouter.use('/me/roadmap', roadmapRouter);
studentRouter.use('/me/project-reviews', projectReviewRouter);

// ==========================================
// Coordinator / Recruiter / Admin Routes
// ==========================================

// List students (with filtering and pagination)
studentRouter.get('/', authenticate, authorize('coordinator', 'admin'), listStudents);

// View specific student profile (Self or Authorized roles)
studentRouter.get('/:id', authenticate, getStudentById);

// Download specific student resume (Self or Authorized roles)
studentRouter.get('/:id/resume/download', authenticate, downloadStudentResumeById);

// Verify student profile (Coordinator, Admin only)
studentRouter.patch('/:id/verify', authenticate, authorize('coordinator', 'admin'), verifyStudentProfile);
studentRouter.patch('/:id/placement-status', authenticate, authorize('coordinator', 'admin'), updatePlacementStatus);
studentRouter.put('/:id/institution', authenticate, authorize('admin'), assignStudentInstitution);

export default studentRouter;
