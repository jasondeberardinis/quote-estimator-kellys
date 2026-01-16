/**
 * Upload Middleware
 * Multer configuration for handling multipart/form-data with image uploads
 * Uses memory storage to keep images as Buffers (no cloud storage required)
 */

import multer from 'multer';
import { Request } from 'express';
import { getLogger } from '../utils/logger';

const logger = getLogger().child({ middleware: 'Upload' });

// Maximum file size: 10MB
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Allowed MIME types for site photos
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
];

/**
 * File filter to validate uploaded images
 */
function fileFilter(
  _req: Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
): void {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    logger.debug('File accepted', { filename: file.originalname, mimetype: file.mimetype });
    callback(null, true);
  } else {
    logger.warn('File rejected - invalid mime type', {
      filename: file.originalname,
      mimetype: file.mimetype,
    });
    callback(new MulterError(`Invalid file type. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`));
  }
}

/**
 * Memory storage configuration
 * Stores files in memory as Buffer objects
 */
const storage = multer.memoryStorage();

/**
 * Multer upload configuration
 */
export const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1, // Only allow one site photo per request
  },
  fileFilter,
});

/**
 * Middleware for single file upload (site photo)
 */
export const sitePhotoUpload = upload.single('sitePhoto');

/**
 * Type extension for Express Request with uploaded file
 */
export interface RequestWithFile extends Request {
  file?: Express.Multer.File;
}

/**
 * Custom error for multer operations
 */
export class MulterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MulterError';
  }
}

/**
 * Error handler for multer errors
 */
export function handleMulterError(error: Error): { message: string; code: string } {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return {
          message: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB`,
          code: 'FILE_TOO_LARGE',
        };
      case 'LIMIT_FILE_COUNT':
        return {
          message: 'Too many files. Only one site photo allowed',
          code: 'TOO_MANY_FILES',
        };
      case 'LIMIT_UNEXPECTED_FILE':
        return {
          message: 'Unexpected field. Use "sitePhoto" for the image upload',
          code: 'UNEXPECTED_FIELD',
        };
      default:
        return {
          message: error.message,
          code: 'UPLOAD_ERROR',
        };
    }
  }

  if (error instanceof MulterError) {
    return {
      message: error.message,
      code: 'INVALID_FILE',
    };
  }

  return {
    message: 'Unknown upload error',
    code: 'UPLOAD_ERROR',
  };
}
