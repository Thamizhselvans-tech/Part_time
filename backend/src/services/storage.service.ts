import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { firebaseStorage } from '../config/firebase';
import { AppError } from '../utils/AppError';

if (env.cloudinary.isConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export interface UploadResult {
  url: string;
  key: string;
}

const sanitizeFilename = (originalName: string): string => {
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const id = crypto.randomBytes(12).toString('hex');
  return `${Date.now()}-${id}${ext}`;
};

export const uploadBuffer = async (
  buffer: Buffer,
  originalName: string,
  folder: 'profiles' | 'resumes' | 'jobs' | string,
  resourceType: 'image' | 'raw',
  contentType?: string
): Promise<UploadResult> => {
  if (env.cloudinary.isConfigured) {
    return new Promise<UploadResult>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `workconnect/${folder}`,
          resource_type: resourceType,
          use_filename: false,
          unique_filename: true,
        },
        (err, result) => {
          if (err || !result) {
            reject(new AppError(502, 'UPLOAD_FAILED', 'Cloud storage upload failed'));
            return;
          }
          resolve({
            url: result.secure_url,
            key: result.public_id,
          });
        }
      );
      stream.end(buffer);
    });
  }

  // Use Firebase Storage in production (or when emulator/storage bucket is available)
  if (env.isProd || process.env.FIREBASE_STORAGE_BUCKET) {
    try {
      const bucket = firebaseStorage.bucket();
      const filename = sanitizeFilename(originalName);
      const objectPath = `${folder}/${filename}`.replace(/\/+/g, '/');
      const token = crypto.randomBytes(16).toString('hex');
      const file = bucket.file(objectPath);
      await file.save(buffer, {
        metadata: {
          contentType: contentType || (resourceType === 'image' ? 'image/jpeg' : 'application/octet-stream'),
          metadata: {
            firebaseStorageDownloadTokens: token,
          },
        },
      });
      const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(
        objectPath
      )}?alt=media&token=${token}`;
      return { url, key: objectPath };
    } catch {
      throw new AppError(502, 'UPLOAD_FAILED', 'Firebase Storage upload failed');
    }
  }

  // Development/test local disk fallback
  const safeBaseFolder = ['profiles', 'resumes', 'jobs'].includes(folder.split('/')[0])
    ? folder.split('/')[0]
    : 'jobs';
  const targetDir = path.join(LOCAL_UPLOADS_DIR, safeBaseFolder);
  await fs.promises.mkdir(targetDir, { recursive: true });
  const filename = sanitizeFilename(originalName);
  const fullPath = path.join(targetDir, filename);
  await fs.promises.writeFile(fullPath, buffer);

  const key = `${safeBaseFolder}/${filename}`;
  return {
    url: `${env.apiBaseUrl}/api/v1/uploads/files/${key}`,
    key,
  };
};

export const deleteStorageObject = async (key: string): Promise<void> => {
  if (!key) return;
  if (env.cloudinary.isConfigured) {
    await cloudinary.uploader.destroy(key).catch(() => null);
    return;
  }
  if (env.isProd || process.env.FIREBASE_STORAGE_BUCKET) {
    try {
      await firebaseStorage.bucket().file(key).delete({ ignoreNotFound: true });
    } catch {
      // ignore missing/transient deletion error
    }
    return;
  }
  const parts = key.split('/');
  if (parts.length >= 2) {
    const p = getLocalUploadPath(parts[0], parts[parts.length - 1]);
    await fs.promises.unlink(p).catch(() => null);
  }
};

export const getLocalUploadPath = (folder: string, filename: string): string => {
  const safeFolder = ['profiles', 'resumes', 'jobs'].includes(folder) ? folder : '';
  const safeFile = path.basename(filename);
  if (!safeFolder || !safeFile) {
    throw new AppError(400, 'INVALID_PATH', 'Invalid file path');
  }
  return path.join(LOCAL_UPLOADS_DIR, safeFolder, safeFile);
};
