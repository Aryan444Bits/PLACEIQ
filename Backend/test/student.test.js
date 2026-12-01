import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import StudentProfile from '../src/models/studentProfile.model.js';
import Resume from '../src/models/resume.model.js';
import JobApplication from '../src/models/jobApplication.model.js';
import storageService from '../src/services/storage.service.js';
import { validateResumeFile } from '../src/utils/fileValidator.js';
import {
  validateStudentProfileInput,
  validateVerifyStudentInput,
} from '../src/validators/student.validator.js';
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
} from '../src/controllers/student.controller.js';

describe('CareerSync AI Student Profile & ImageKit Resume Management Tests', () => {
  // Helpers to generate sample valid PDF buffers
  const createValidPdfBuffer = (content = 'Test Resume Document Body') => {
    return Buffer.concat([
      Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n'),
      Buffer.from(content),
      Buffer.from('\nxref\n0 1\n0000000000 65535 f \ntrailer\n<< /Root 1 0 R >>\nstartxref\n500\n%%EOF\n'),
    ]);
  };

  const createMockRes = () => {
    const res = {
      statusCode: 200,
      headers: {},
      body: null,
      redirectUrl: null,
      status: function (code) {
        this.statusCode = code;
        return this;
      },
      json: function (payload) {
        this.body = payload;
        return this;
      },
      setHeader: function (key, value) {
        this.headers[key] = value;
        return this;
      },
      redirect: function (url) {
        this.statusCode = 302;
        this.redirectUrl = url;
        return this;
      },
    };
    return res;
  };

  const studentUser = {
    _id: new mongoose.Types.ObjectId('507f191e810c19729de860ea'),
    name: 'Alice Johnson',
    email: 'alice@campus.edu',
    role: 'student',
    isActive: true,
  };

  const otherStudentUser = {
    _id: new mongoose.Types.ObjectId('507f191e810c19729de860eb'),
    name: 'Bob Smith',
    email: 'bob@campus.edu',
    role: 'student',
    isActive: true,
  };

  const coordinatorUser = {
    _id: new mongoose.Types.ObjectId('507f191e810c19729de860ec'),
    name: 'Dr. Placement Officer',
    email: 'placement@campus.edu',
    role: 'coordinator',
    isActive: true,
    coordinatorScopes: [{ institution: 'IIT Delhi', branches: [], batches: [] }],
  };

  describe('1. Student Profile Validator Tests', () => {
    test('Validates and sanitizes full student profile input', () => {
      const input = {
        branch: 'CSE',
        batch: 2026,
        cgpa: 8.95,
        targetRole: 'Full Stack Engineer',
        placementStatus: 'unplaced',
        skills: [
          { name: 'Node.js', category: 'backend', proficiency: 'advanced' },
          { name: 'React', category: 'frontend', proficiency: 'intermediate' },
        ],
        education: [
          {
            institution: 'IIT Delhi',
            degree: 'B.Tech',
            fieldOfStudy: 'Computer Science',
            grade: '8.95',
            isCurrent: true,
          },
        ],
        projects: [
          {
            title: 'CareerSync AI Platform',
            description: 'AI-Powered placement prep',
            technologies: ['Node.js', 'MongoDB', 'Express'],
            link: 'https://careersync.ai',
          },
        ],
        internships: [
          {
            role: 'Software Engineer Intern',
            company: 'Tech Corp',
            location: 'Remote',
          },
        ],
        workExperience: [
          {
            role: 'Junior Dev',
            company: 'Startup Inc',
          },
        ],
        certifications: [
          {
            name: 'AWS Solutions Architect',
            issuingOrganization: 'Amazon Web Services',
          },
        ],
        achievements: [
          {
            title: 'First Place Hackathon',
            awarder: 'Major League Hacking',
          },
        ],
        socialProfiles: {
          github: 'https://github.com/alice',
          linkedin: 'https://linkedin.com/in/alice',
        },
      };

      const result = validateStudentProfileInput(input);
      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.sanitized.branch, 'CSE');
      assert.strictEqual(result.sanitized.batch, 2026);
      assert.strictEqual(result.sanitized.cgpa, 8.95);
      assert.strictEqual(result.sanitized.targetRole, 'Full Stack Engineer');
      assert.strictEqual(result.sanitized.placementStatus, undefined);
      assert.strictEqual(result.sanitized.skills.length, 2);
      assert.strictEqual(result.sanitized.education.length, 1);
      assert.strictEqual(result.sanitized.projects.length, 1);
      assert.strictEqual(result.sanitized.internships.length, 1);
      assert.strictEqual(result.sanitized.certifications.length, 1);
      assert.strictEqual(result.sanitized.achievements.length, 1);
    });

    test('Strips protected fields from update body to prevent privilege escalation', () => {
      const input = {
        branch: 'IT',
        verified: 'verified',
        verifiedBy: '507f191e810c19729de860ec',
        verifiedAt: new Date(),
        userId: '507f191e810c19729de860ec',
        currentResumeId: '507f191e810c19729de860ed',
        skills: [{ name: 'Express', isVerified: true }],
      };

      const result = validateStudentProfileInput(input);
      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.sanitized.branch, 'IT');
      assert.strictEqual(result.sanitized.verified, undefined);
      assert.strictEqual(result.sanitized.verifiedBy, undefined);
      assert.strictEqual(result.sanitized.verifiedAt, undefined);
      assert.strictEqual(result.sanitized.userId, undefined);
      assert.strictEqual(result.sanitized.currentResumeId, undefined);
      assert.strictEqual(result.sanitized.skills[0].isVerified, false);
    });

    test('Rejects invalid branch', () => {
      const result = validateStudentProfileInput({ branch: 'ASTRONOMY' });
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.code, 'INVALID_BRANCH');
    });

    test('Rejects invalid batch year', () => {
      const result = validateStudentProfileInput({ batch: 1980 });
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.code, 'INVALID_BATCH');
    });

    test('Rejects negative or excessive CGPA', () => {
      const negResult = validateStudentProfileInput({ cgpa: -1 });
      assert.strictEqual(negResult.isValid, false);
      assert.strictEqual(negResult.code, 'INVALID_CGPA');

      const highResult = validateStudentProfileInput({ cgpa: 11.5 });
      assert.strictEqual(highResult.isValid, false);
      assert.strictEqual(highResult.code, 'INVALID_CGPA');
    });

    test('Rejects invalid skills and education structure', () => {
      const badSkill = validateStudentProfileInput({ skills: [{}] });
      assert.strictEqual(badSkill.isValid, false);
      assert.strictEqual(badSkill.code, 'INVALID_SKILL_ITEM');

      const badEdu = validateStudentProfileInput({ education: [{ institution: 'IIT' }] });
      assert.strictEqual(badEdu.isValid, false);
      assert.strictEqual(badEdu.code, 'INVALID_EDUCATION_ITEM');
    });

    test('Validates coordinator profile verification status', () => {
      const validVerify = validateVerifyStudentInput({ status: 'verified' });
      assert.strictEqual(validVerify.isValid, true);
      assert.strictEqual(validVerify.status, 'verified');

      const validReject = validateVerifyStudentInput({ status: 'rejected' });
      assert.strictEqual(validReject.isValid, true);
      assert.strictEqual(validReject.status, 'rejected');

      const missing = validateVerifyStudentInput({});
      assert.strictEqual(missing.isValid, false);
      assert.strictEqual(missing.code, 'STATUS_REQUIRED');

      const invalid = validateVerifyStudentInput({ status: 'unknown_status' });
      assert.strictEqual(invalid.isValid, false);
      assert.strictEqual(invalid.code, 'INVALID_VERIFICATION_STATUS');
    });
  });

  describe('2. Resume File Validator & Binary Signature Tests', () => {
    test('Accepts valid PDF document with %PDF magic bytes and %%EOF marker', () => {
      const validBuffer = createValidPdfBuffer();
      const file = {
        buffer: validBuffer,
        originalname: 'my-resume.pdf',
        mimetype: 'application/pdf',
        size: validBuffer.length,
      };

      const result = validateResumeFile(file);
      assert.strictEqual(result.isValid, true);
    });

    test('Rejects missing file object', () => {
      const result = validateResumeFile(null);
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.error.code, 'FILE_REQUIRED');
    });

    test('Rejects empty file (0 bytes)', () => {
      const file = {
        buffer: Buffer.alloc(0),
        originalname: 'empty.pdf',
        mimetype: 'application/pdf',
        size: 0,
      };

      const result = validateResumeFile(file);
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.error.code, 'EMPTY_FILE');
    });

    test('Rejects non-PDF file extension', () => {
      const validBuffer = createValidPdfBuffer();
      const file = {
        buffer: validBuffer,
        originalname: 'malicious.exe',
        mimetype: 'application/pdf',
        size: validBuffer.length,
      };

      const result = validateResumeFile(file);
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.error.code, 'INVALID_FILE_EXTENSION');
    });

    test('Rejects non-PDF MIME type', () => {
      const validBuffer = createValidPdfBuffer();
      const file = {
        buffer: validBuffer,
        originalname: 'resume.pdf',
        mimetype: 'application/octet-stream',
        size: validBuffer.length,
      };

      const result = validateResumeFile(file);
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.error.code, 'INVALID_MIME_TYPE');
    });

    test('Rejects fake PDF missing %PDF binary header (spoofed extension)', () => {
      const fakeBuffer = Buffer.from('NOT_A_REAL_PDF_HEADER_DATA_CONTENT_HERE_WITH_MANY_BYTES_%%EOF');
      const file = {
        buffer: fakeBuffer,
        originalname: 'fake.pdf',
        mimetype: 'application/pdf',
        size: fakeBuffer.length,
      };

      const result = validateResumeFile(file);
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.error.code, 'INVALID_FILE_SIGNATURE');
    });

    test('Rejects corrupted PDF missing %%EOF marker', () => {
      const truncatedBuffer = Buffer.from('%PDF-1.4\nSome random content without proper trailer or end of file marker');
      const file = {
        buffer: truncatedBuffer,
        originalname: 'corrupt.pdf',
        mimetype: 'application/pdf',
        size: truncatedBuffer.length,
      };

      const result = validateResumeFile(file);
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.error.code, 'CORRUPTED_PDF');
    });

    test('Rejects oversized file exceeding maximum limit', () => {
      const file = {
        buffer: Buffer.alloc(10 * 1024 * 1024),
        originalname: 'huge.pdf',
        mimetype: 'application/pdf',
        size: 10 * 1024 * 1024,
      };

      const result = validateResumeFile(file);
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.error.code, 'FILE_TOO_LARGE');
    });
  });

  describe('3. ImageKit Storage Service Tests', () => {
    test('Computes SHA-256 checksum correctly', () => {
      const buffer = createValidPdfBuffer('Checksum sample');
      const checksum = storageService.computeChecksum(buffer);
      const expected = crypto.createHash('sha256').update(buffer).digest('hex');
      assert.strictEqual(checksum, expected);
    });

    test('Generates safe collision-resistant filename for ImageKit', () => {
      const studentId = '507f191e810c19729de860ea';
      const name = storageService.generateStoredFileName(studentId, 'resume.pdf');
      assert.ok(name.startsWith(`resume-${studentId}`));
      assert.ok(name.endsWith('.pdf'));
    });

    test('uploadResume uploads to ImageKit and returns cloud link and metadata', async () => {
      const buffer = createValidPdfBuffer('Alice Cloud Resume');
      const originalImageKit = storageService.imagekit;

      // Mock imagekit client instance
      storageService.imagekit = {
        upload: async ({ fileName }) => ({
          fileId: 'ik-test-file-id-123',
          name: fileName,
          url: `https://ik.imagekit.io/careersync/resumes/${fileName}`,
          size: buffer.length,
        }),
      };

      const result = await storageService.uploadResume('507f191e810c19729de860ea', buffer, 'Alice_Resume.pdf');

      storageService.imagekit = originalImageKit;

      assert.strictEqual(result.fileId, 'ik-test-file-id-123');
      assert.ok(result.fileUrl.startsWith('https://ik.imagekit.io/careersync/resumes/'));
      assert.strictEqual(result.fileSize, buffer.length);
      assert.strictEqual(result.storageProvider, 'imagekit');
    });

    test('deleteResume calls ImageKit deleteFile and returns true on success', async () => {
      const originalImageKit = storageService.imagekit;

      let deletedFileId = null;
      storageService.imagekit = {
        deleteFile: async (fileId) => {
          deletedFileId = fileId;
        },
      };

      const deleted = await storageService.deleteResume('ik-test-file-id-123');

      storageService.imagekit = originalImageKit;

      assert.strictEqual(deleted, true);
      assert.strictEqual(deletedFileId, 'ik-test-file-id-123');
    });

    test('deleteResume handles missing fileId without throwing', async () => {
      const result = await storageService.deleteResume(null);
      assert.strictEqual(result, false);
    });
  });

  describe('4. Student Profile & Resume Controller Tests', () => {
    test('getMyProfile returns profile data with populated fields', async () => {
      const originalFindOne = StudentProfile.findOne;
      StudentProfile.findOne = () => ({
        populate: () => ({
          populate: async () => ({
            _id: 'prof-123',
            userId: { name: 'Alice', email: 'alice@campus.edu' },
            branch: 'CSE',
            batch: 2026,
            cgpa: 8.5,
            targetRole: 'Backend Dev',
            verified: 'pending',
          }),
        }),
      });

      const req = { user: studentUser };
      const res = createMockRes();

      await getMyProfile(req, res, () => {});

      StudentProfile.findOne = originalFindOne;

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.profile.branch, 'CSE');
    });

    test('getMyProfile returns 404 when profile does not exist', async () => {
      const originalFindOne = StudentProfile.findOne;
      StudentProfile.findOne = () => ({
        populate: () => ({
          populate: async () => null,
        }),
      });

      const req = { user: studentUser };
      const res = createMockRes();

      await getMyProfile(req, res, () => {});

      StudentProfile.findOne = originalFindOne;

      assert.strictEqual(res.statusCode, 404);
      assert.strictEqual(res.body.error.code, 'PROFILE_NOT_FOUND');
    });

    test('upsertMyProfile validates input and updates student profile', async () => {
      const originalFindOneAndUpdate = StudentProfile.findOneAndUpdate;
      StudentProfile.findOneAndUpdate = (query, update) => ({
        populate: () => ({
          populate: async () => ({
            _id: 'prof-123',
            userId: query.userId,
            branch: update.$set.branch,
            cgpa: update.$set.cgpa,
            targetRole: update.$set.targetRole,
          }),
        }),
      });

      const req = {
        user: studentUser,
        body: {
          branch: 'IT',
          cgpa: 9.1,
          targetRole: 'Software Engineer',
        },
      };
      const res = createMockRes();

      await upsertMyProfile(req, res, () => {});

      StudentProfile.findOneAndUpdate = originalFindOneAndUpdate;

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.profile.branch, 'IT');
      assert.strictEqual(res.body.data.profile.cgpa, 9.1);
    });

    test('upsertMyProfile rejects invalid branch with 400', async () => {
      const req = {
        user: studentUser,
        body: { branch: 'NON_EXISTENT_BRANCH' },
      };
      const res = createMockRes();

      await upsertMyProfile(req, res, () => {});

      assert.strictEqual(res.statusCode, 400);
      assert.strictEqual(res.body.error.code, 'INVALID_BRANCH');
    });

    test('uploadResume successfully uploads new resume to ImageKit and stores link in MongoDB', async () => {
      const originalFindOne = StudentProfile.findOne;
      const originalResumeFindOne = Resume.findOne;
      const originalResumeCreate = Resume.create;
      const originalUploadResume = storageService.uploadResume;

      const mockProfile = {
        _id: 'prof-123',
        userId: studentUser._id,
        currentResumeId: null,
        save: async () => {},
      };

      StudentProfile.findOne = async () => mockProfile;
      Resume.findOne = async () => null; // No previous resume

      storageService.uploadResume = async (studentId, buffer, originalName) => ({
        fileId: 'ik-file-alice-123',
        fileUrl: 'https://ik.imagekit.io/careersync/resumes/resume-alice.pdf',
        storedFileName: 'resume-alice.pdf',
        fileSize: buffer.length,
        checksum: 'fakechecksum123',
        storageProvider: 'imagekit',
      });

      let createdResume = null;
      Resume.create = async (doc) => {
        createdResume = {
          _id: new mongoose.Types.ObjectId(),
          ...doc,
          uploadDate: new Date(),
        };
        return createdResume;
      };

      const pdfBuffer = createValidPdfBuffer('Alice Test Resume for Upload');
      const req = {
        user: studentUser,
        file: {
          buffer: pdfBuffer,
          originalname: 'Alice_Resume.pdf',
          mimetype: 'application/pdf',
          size: pdfBuffer.length,
        },
      };
      const res = createMockRes();

      await uploadResume(req, res, () => {});

      StudentProfile.findOne = originalFindOne;
      Resume.findOne = originalResumeFindOne;
      Resume.create = originalResumeCreate;
      storageService.uploadResume = originalUploadResume;

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.message, 'Resume uploaded successfully');
      assert.strictEqual(res.body.data.resume.fileName, 'Alice_Resume.pdf');
      assert.strictEqual(res.body.data.resume.fileUrl, 'https://ik.imagekit.io/careersync/resumes/resume-alice.pdf');
      assert.strictEqual(mockProfile.currentResumeId, createdResume._id);
    });

    test('uploadResume safely replaces existing resume, deactivating old and deleting old file from ImageKit', async () => {
      const originalFindOne = StudentProfile.findOne;
      const originalResumeFindOne = Resume.findOne;
      const originalResumeCreate = Resume.create;
      const originalUploadResume = storageService.uploadResume;
      const originalDeleteResume = storageService.deleteResume;

      const oldResume = {
        _id: new mongoose.Types.ObjectId(),
        studentId: studentUser._id,
        fileId: 'ik-old-file-999',
        fileUrl: 'https://ik.imagekit.io/careersync/resumes/old.pdf',
        isActive: true,
        save: async function () { this.isActive = false; },
      };

      const mockProfile = {
        _id: 'prof-123',
        userId: studentUser._id,
        currentResumeId: oldResume._id,
        save: async () => {},
      };

      StudentProfile.findOne = async () => mockProfile;
      Resume.findOne = async () => oldResume;

      let deletedFileId = null;
      storageService.deleteResume = async (fileId) => {
        deletedFileId = fileId;
        return true;
      };

      storageService.uploadResume = async (studentId, buffer, originalName) => ({
        fileId: 'ik-new-file-001',
        fileUrl: 'https://ik.imagekit.io/careersync/resumes/new.pdf',
        storedFileName: 'new.pdf',
        fileSize: buffer.length,
        checksum: 'newchecksum456',
        storageProvider: 'imagekit',
      });

      Resume.create = async (doc) => ({
        _id: new mongoose.Types.ObjectId(),
        ...doc,
        uploadDate: new Date(),
      });

      const newPdfBuffer = createValidPdfBuffer('New Replacement Resume');
      const req = {
        user: studentUser,
        file: {
          buffer: newPdfBuffer,
          originalname: 'Alice_Resume_v2.pdf',
          mimetype: 'application/pdf',
          size: newPdfBuffer.length,
        },
      };
      const res = createMockRes();

      await uploadResume(req, res, () => {});

      StudentProfile.findOne = originalFindOne;
      Resume.findOne = originalResumeFindOne;
      Resume.create = originalResumeCreate;
      storageService.uploadResume = originalUploadResume;
      storageService.deleteResume = originalDeleteResume;

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(res.body.message, 'Resume replaced successfully');
      assert.strictEqual(oldResume.isActive, false);
      assert.strictEqual(deletedFileId, 'ik-old-file-999');
    });

    test('uploadResume rejects corrupted PDF and cleans up without touching DB', async () => {
      const corruptedBuffer = Buffer.from('Not a PDF');
      const req = {
        user: studentUser,
        file: {
          buffer: corruptedBuffer,
          originalname: 'bad.pdf',
          mimetype: 'application/pdf',
          size: corruptedBuffer.length,
        },
      };
      const res = createMockRes();

      await uploadResume(req, res, () => {});

      assert.strictEqual(res.statusCode, 400);
      assert.strictEqual(res.body.error.code, 'INVALID_FILE_SIGNATURE');
    });

    test('getMyResume returns active resume metadata and ImageKit link', async () => {
      const originalFindOne = Resume.findOne;
      Resume.findOne = async () => ({
        _id: 'resume-123',
        fileName: 'Alice_Resume.pdf',
        fileUrl: 'https://ik.imagekit.io/careersync/resumes/alice.pdf',
        fileSize: 1024,
        mimeType: 'application/pdf',
        checksum: 'abc123hash',
        uploadDate: new Date(),
        isActive: true,
        parsingStatus: 'completed',
      });

      const req = { user: studentUser };
      const res = createMockRes();

      await getMyResume(req, res, () => {});

      Resume.findOne = originalFindOne;

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.data.resume.fileName, 'Alice_Resume.pdf');
      assert.strictEqual(res.body.data.resume.fileUrl, 'https://ik.imagekit.io/careersync/resumes/alice.pdf');
      assert.strictEqual(res.body.data.resume.parsingStatus, 'completed');
    });

    test('getMyResume returns 404 when student has no active resume', async () => {
      const originalFindOne = Resume.findOne;
      Resume.findOne = async () => null;

      const req = { user: studentUser };
      const res = createMockRes();

      await getMyResume(req, res, () => {});

      Resume.findOne = originalFindOne;

      assert.strictEqual(res.statusCode, 404);
      assert.strictEqual(res.body.error.code, 'RESUME_NOT_FOUND');
    });

    test('downloadMyResume redirects to ImageKit CDN URL', async () => {
      const originalFindOne = Resume.findOne;
      Resume.findOne = async () => ({
        _id: 'resume-123',
        fileName: 'stream.pdf',
        fileUrl: 'https://ik.imagekit.io/careersync/resumes/stream.pdf',
        fileSize: 1024,
        mimeType: 'application/pdf',
        isActive: true,
      });

      const req = { user: studentUser };
      const res = createMockRes();

      await downloadMyResume(req, res, () => {});

      Resume.findOne = originalFindOne;

      assert.strictEqual(res.statusCode, 302);
      assert.strictEqual(res.redirectUrl, 'https://ik.imagekit.io/careersync/resumes/stream.pdf');
    });

    test('deleteMyResume deletes ImageKit file, marks/deletes DB record, and unsets profile reference', async () => {
      const originalResumeFindOne = Resume.findOne;
      const originalJobApplicationExists = JobApplication.exists;
      const originalResumeDeleteOne = Resume.deleteOne;
      const originalProfileUpdateOne = StudentProfile.updateOne;
      const originalDeleteResume = storageService.deleteResume;

      Resume.findOne = async () => ({
        _id: 'resume-del-123',
        fileId: 'ik-del-file-123',
        isActive: true,
      });
      JobApplication.exists = async () => false;

      let imagekitDeletedFileId = null;
      storageService.deleteResume = async (fileId) => {
        imagekitDeletedFileId = fileId;
        return true;
      };

      let resumeDeleted = false;
      Resume.deleteOne = async () => { resumeDeleted = true; };

      let profileUnset = false;
      StudentProfile.updateOne = async (q, u) => {
        if (u.$set && u.$set.currentResumeId === null) profileUnset = true;
      };

      const req = { user: studentUser };
      const res = createMockRes();

      await deleteMyResume(req, res, () => {});

      Resume.findOne = originalResumeFindOne;
      JobApplication.exists = originalJobApplicationExists;
      Resume.deleteOne = originalResumeDeleteOne;
      StudentProfile.updateOne = originalProfileUpdateOne;
      storageService.deleteResume = originalDeleteResume;

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.message, 'Resume deleted successfully');
      assert.strictEqual(imagekitDeletedFileId, 'ik-del-file-123');
      assert.strictEqual(resumeDeleted, true);
      assert.strictEqual(profileUnset, true);
    });

    test('deleteMyResume retains a resume that is attached to submitted applications', async () => {
      const originalResumeFindOne = Resume.findOne;
      const originalResumeUpdateOne = Resume.updateOne;
      const originalJobApplicationExists = JobApplication.exists;
      const originalResumeDeleteOne = Resume.deleteOne;
      const originalProfileUpdateOne = StudentProfile.updateOne;
      const originalDeleteResume = storageService.deleteResume;

      Resume.findOne = async () => ({
        _id: 'resume-used-by-application',
        fileId: 'ik-retained-file',
        isActive: true,
      });
      JobApplication.exists = async () => true;
      let deactivated = false;
      Resume.updateOne = async (_filter, update) => {
        deactivated = update.$set.isActive === false;
      };
      let profileUnset = false;
      StudentProfile.updateOne = async (_filter, update) => {
        profileUnset = update.$set.currentResumeId === null;
      };
      let fileDeleted = false;
      storageService.deleteResume = async () => {
        fileDeleted = true;
      };
      let resumeDeleted = false;
      Resume.deleteOne = async () => { resumeDeleted = true; };

      const req = { user: studentUser };
      const res = createMockRes();
      await deleteMyResume(req, res, () => {});

      Resume.findOne = originalResumeFindOne;
      Resume.updateOne = originalResumeUpdateOne;
      JobApplication.exists = originalJobApplicationExists;
      Resume.deleteOne = originalResumeDeleteOne;
      StudentProfile.updateOne = originalProfileUpdateOne;
      storageService.deleteResume = originalDeleteResume;

      assert.strictEqual(res.statusCode, 200);
      assert.match(res.body.message, /retained for submitted applications/);
      assert.strictEqual(deactivated, true);
      assert.strictEqual(profileUnset, true);
      assert.strictEqual(fileDeleted, false);
      assert.strictEqual(resumeDeleted, false);
    });

    test('listStudents returns paginated student list for coordinator', async () => {
      const originalFind = StudentProfile.find;
      const originalCount = StudentProfile.countDocuments;

      StudentProfile.find = () => ({
        populate: () => ({
          populate: () => ({
            sort: () => ({
              skip: () => ({
                limit: async () => [
                  { _id: 'prof-1', branch: 'CSE', batch: 2026 },
                  { _id: 'prof-2', branch: 'IT', batch: 2026 },
                ],
              }),
            }),
          }),
        }),
      });

      StudentProfile.countDocuments = async () => 2;

      const req = {
        user: coordinatorUser,
        query: { branch: 'CSE', page: '1', limit: '10' },
      };
      const res = createMockRes();

      await listStudents(req, res, () => {});

      StudentProfile.find = originalFind;
      StudentProfile.countDocuments = originalCount;

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.data.students.length, 2);
      assert.strictEqual(res.body.data.pagination.totalCount, 2);
    });

    test('getStudentById blocks student from viewing another student profile (403 FORBIDDEN)', async () => {
      const originalFindOne = StudentProfile.findOne;
      StudentProfile.findOne = async () => ({
        _id: new mongoose.Types.ObjectId('507f191e810c19729de860ee'),
        userId: otherStudentUser._id,
      });

      const req = {
        user: studentUser,
        params: { id: otherStudentUser._id.toString() },
      };
      const res = createMockRes();

      await getStudentById(req, res, () => {});

      StudentProfile.findOne = originalFindOne;

      assert.strictEqual(res.statusCode, 403);
      assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    });

    test('downloadStudentResumeById blocks student from downloading another student resume (403 FORBIDDEN)', async () => {
      const originalResumeFindOne = Resume.findOne;
      Resume.findOne = async () => ({
        _id: 'other-resume-123',
        studentId: otherStudentUser._id,
        fileUrl: 'https://ik.imagekit.io/careersync/resumes/other.pdf',
        isActive: true,
        fileName: 'Bob_Resume.pdf',
      });

      const req = {
        user: studentUser,
        params: { id: otherStudentUser._id.toString() },
      };
      const res = createMockRes();

      await downloadStudentResumeById(req, res, () => {});

      Resume.findOne = originalResumeFindOne;

      assert.strictEqual(res.statusCode, 403);
      assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    });

    test('downloadStudentResumeById allows coordinator to download student resume via ImageKit redirect', async () => {
      const originalResumeFindOne = Resume.findOne;
      const originalProfileFindOne = StudentProfile.findOne;
      Resume.findOne = async () => ({
        _id: new mongoose.Types.ObjectId(),
        studentId: otherStudentUser._id,
        fileName: 'Bob_Resume.pdf',
        fileUrl: 'https://ik.imagekit.io/careersync/resumes/Bob_Resume.pdf',
        fileSize: 2048,
        mimeType: 'application/pdf',
        isActive: true,
      });
      StudentProfile.findOne = async () => ({
        userId: otherStudentUser._id,
        institution: 'IIT Delhi',
        branch: 'CSE',
        batch: 2026,
      });

      const req = {
        user: coordinatorUser,
        params: { id: otherStudentUser._id.toString() },
      };
      const res = createMockRes();

      await downloadStudentResumeById(req, res, () => {});

      Resume.findOne = originalResumeFindOne;
      StudentProfile.findOne = originalProfileFindOne;

      assert.strictEqual(res.statusCode, 302);
      assert.strictEqual(res.redirectUrl, 'https://ik.imagekit.io/careersync/resumes/Bob_Resume.pdf');
    });

    test('verifyStudentProfile allows coordinator to verify student profile', async () => {
      const originalFindOne = StudentProfile.findOne;

      const mockProfile = {
        _id: 'prof-verify-123',
        userId: studentUser._id,
        institution: 'IIT Delhi',
        branch: 'CSE',
        batch: 2026,
        verified: 'pending',
        verifiedBy: null,
        verifiedAt: null,
        save: async () => {},
      };

      StudentProfile.findOne = async () => mockProfile;

      const req = {
        user: coordinatorUser,
        params: { id: studentUser._id.toString() },
        body: { status: 'verified' },
      };
      const res = createMockRes();

      await verifyStudentProfile(req, res, () => {});

      StudentProfile.findOne = originalFindOne;

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(mockProfile.verified, 'verified');
      assert.strictEqual(mockProfile.verifiedBy, coordinatorUser._id);
      assert.ok(mockProfile.verifiedAt instanceof Date);
    });
  });
});
