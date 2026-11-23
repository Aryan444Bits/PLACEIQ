import multer from 'multer';
import env from '../config/env.js';

// Configure multer in-memory storage for secure pre-storage validation
const storage = multer.memoryStorage();
const maxBytes = env.MAX_FILE_SIZE || 5 * 1024 * 1024;

const upload = multer({
  storage,
  limits: {
    fileSize: maxBytes,
    files: 1,
  },
}).single('resume');

/**
 * Middleware wrapper for handling resume file upload via Multer.
 * Converts Multer errors into predictable JSON responses.
 */
export const handleResumeUpload = (req, res, next) => {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        const maxMb = (maxBytes / (1024 * 1024)).toFixed(1);
        return res.status(400).json({
          success: false,
          error: {
            code: 'FILE_TOO_LARGE',
            message: `File exceeds the maximum allowable size of ${maxMb}MB.`,
          },
        });
      }
      return res.status(400).json({
        success: false,
        error: {
          code: 'UPLOAD_ERROR',
          message: err.message,
        },
      });
    } else if (err) {
      return next(err);
    }
    next();
  });
};

export default {
  handleResumeUpload,
};
