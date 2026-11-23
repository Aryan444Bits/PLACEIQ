import ImageKit from 'imagekit';
import crypto from 'crypto';
import env from '../config/env.js';

/**
 * Storage Service for managing resume file persistence on ImageKit Cloud Storage.
 * Stores the physical document in ImageKit and provides metadata/URLs for MongoDB.
 */
class StorageService {
  constructor() {
    this.imagekit = null;
    this.initClient();
  }

  /**
   * Initializes or refreshes the ImageKit client using environment credentials.
   */
  initClient() {
    if (env.IMAGEKIT_PUBLIC_KEY && env.IMAGEKIT_PRIVATE_KEY && env.IMAGEKIT_URL_ENDPOINT) {
      this.imagekit = new ImageKit({
        publicKey: env.IMAGEKIT_PUBLIC_KEY,
        privateKey: env.IMAGEKIT_PRIVATE_KEY,
        urlEndpoint: env.IMAGEKIT_URL_ENDPOINT,
      });
    }
  }

  /**
   * Computes SHA-256 checksum of a file buffer.
   *
   * @param {Buffer} buffer
   * @returns {string} hex hash
   */
  computeChecksum(buffer) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * Generates a safe, collision-resistant stored filename for cloud storage.
   * Format: resume-<studentId>-<timestamp>-<randomHex>.pdf
   *
   * @param {string} studentId
   * @param {string} originalName
   * @returns {string}
   */
  generateStoredFileName(studentId, originalName) {
    const safeStudentId = studentId.toString().replace(/[^a-zA-Z0-9]/g, '');
    const timestamp = Date.now();
    const randomSuffix = crypto.randomBytes(4).toString('hex');
    return `resume-${safeStudentId}-${timestamp}-${randomSuffix}.pdf`;
  }

  /**
   * Uploads a resume buffer to ImageKit cloud storage.
   *
   * @param {string} studentId
   * @param {Buffer} buffer
   * @param {string} originalName
   * @returns {Promise<{ fileId: string, fileUrl: string, storedFileName: string, fileSize: number, checksum: string, storageProvider: string }>}
   */
  async uploadResume(studentId, buffer, originalName) {
    if (!this.imagekit) {
      this.initClient();
    }

    if (!this.imagekit) {
      const err = new Error('ImageKit cloud storage is not configured. Please set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT in .env');
      err.code = 'IMAGEKIT_NOT_CONFIGURED';
      throw err;
    }

    const checksum = this.computeChecksum(buffer);
    const storedFileName = this.generateStoredFileName(studentId, originalName);

    const uploadResponse = await this.imagekit.upload({
      file: buffer,
      fileName: storedFileName,
      folder: env.IMAGEKIT_FOLDER || '/careersync/resumes',
      tags: ['resume', `student_${studentId}`],
      useUniqueFileName: false,
    });

    return {
      fileId: uploadResponse.fileId,
      fileUrl: uploadResponse.url,
      storedFileName: uploadResponse.name || storedFileName,
      fileSize: uploadResponse.size || buffer.length,
      checksum,
      storageProvider: 'imagekit',
    };
  }

  /**
   * Deletes a file from ImageKit cloud storage using its fileId.
   * Does not throw if file doesn't exist or deletion fails.
   *
   * @param {string} fileId
   * @returns {Promise<boolean>}
   */
  async deleteResume(fileId) {
    if (!fileId) return false;

    if (!this.imagekit) {
      this.initClient();
    }

    if (!this.imagekit) return false;

    try {
      await this.imagekit.deleteFile(fileId);
      return true;
    } catch (err) {
      console.error(`Failed to delete ImageKit file ${fileId}:`, err.message);
      return false;
    }
  }

  /**
   * Downloads an already authorized resume buffer from its cloud URL.
   */
  async downloadResume(fileUrl) {
    if (!fileUrl) {
      const err = new Error('Resume cloud URL is missing.');
      err.code = 'RESUME_URL_MISSING';
      throw err;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let response;
    try {
      response = await fetch(fileUrl, { redirect: 'follow', signal: controller.signal });
    } catch (err) {
      if (err.name === 'AbortError') {
        const timeoutErr = new Error('Timed out while downloading resume from cloud storage.');
        timeoutErr.code = 'STORAGE_TIMEOUT';
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
    if (!response.ok) {
      const err = new Error(`Failed to download resume from cloud storage (${response.status}).`);
      err.code = 'STORAGE_FAILURE';
      throw err;
    }

    return Buffer.from(await response.arrayBuffer());
  }
}

export const storageService = new StorageService();
export default storageService;
