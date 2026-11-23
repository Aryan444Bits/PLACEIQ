import env from '../config/env.js';

// PDF Magic Header bytes: %PDF (0x25 0x50 0x44 0x46)
const PDF_MAGIC_BYTES = Buffer.from([0x25, 0x50, 0x44, 0x46]);
const PDF_EOF_MARKER = Buffer.from('%%EOF');

/**
 * Validates uploaded resume file buffer, MIME type, size, and binary signature.
 *
 * @param {Object} file - Multer file object
 * @returns {{ isValid: boolean, error?: { code: string, message: string } }}
 */
export const validateResumeFile = (file) => {
  if (!file || !file.buffer) {
    return {
      isValid: false,
      error: {
        code: 'FILE_REQUIRED',
        message: 'No resume file provided for upload.',
      },
    };
  }

  // 1. Check for empty file
  if (file.size === 0 || file.buffer.length === 0) {
    return {
      isValid: false,
      error: {
        code: 'EMPTY_FILE',
        message: 'The uploaded file is empty (0 bytes).',
      },
    };
  }

  // 2. Check configurable file size limit
  const maxBytes = env.MAX_FILE_SIZE || 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(1);
    return {
      isValid: false,
      error: {
        code: 'FILE_TOO_LARGE',
        message: `File exceeds the maximum allowable size of ${maxMb}MB.`,
      },
    };
  }

  // 3. MIME type check
  if (file.mimetype !== 'application/pdf') {
    return {
      isValid: false,
      error: {
        code: 'INVALID_MIME_TYPE',
        message: 'Only PDF documents are supported for resume upload.',
      },
    };
  }

  // 4. File extension check
  if (!file.originalname.toLowerCase().endsWith('.pdf')) {
    return {
      isValid: false,
      error: {
        code: 'INVALID_FILE_EXTENSION',
        message: 'Resume file must have a .pdf extension.',
      },
    };
  }

  // 5. Binary magic number check (%PDF header)
  if (file.buffer.length < 4 || !file.buffer.subarray(0, 4).equals(PDF_MAGIC_BYTES)) {
    return {
      isValid: false,
      error: {
        code: 'INVALID_FILE_SIGNATURE',
        message: 'File content does not match a valid PDF file signature.',
      },
    };
  }

  // 6. Basic corruption check (must contain minimum structure and EOF indicator)
  // Valid PDF files have %%EOF near the end or at least minimal 30-byte header/trailer structure
  if (file.buffer.length < 50) {
    return {
      isValid: false,
      error: {
        code: 'CORRUPTED_PDF',
        message: 'The PDF file appears corrupted or incomplete (file truncated).',
      },
    };
  }

  const hasEof = file.buffer.includes(PDF_EOF_MARKER);
  if (!hasEof) {
    return {
      isValid: false,
      error: {
        code: 'CORRUPTED_PDF',
        message: 'The PDF file appears corrupted (missing %%EOF end-of-file marker).',
      },
    };
  }

  return { isValid: true };
};

export default {
  validateResumeFile,
};
