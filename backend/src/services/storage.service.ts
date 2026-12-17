import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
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
  folder: 'profiles' | 'resumes' | 'jobs',
  resourceType: 'image' | 'raw'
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

  if (env.isProd) {
    throw new AppError(500, 'STORAGE_NOT_CONFIGURED', 'Cloudinary credentials are missing');
  }

  // Development/test local disk fallback
  const targetDir = path.join(LOCAL_UPLOADS_DIR, folder);
  await fs.promises.mkdir(targetDir, { recursive: true });
  const filename = sanitizeFilename(originalName);
  const fullPath = path.join(targetDir, filename);
  await fs.promises.writeFile(fullPath, buffer);

  const key = `${folder}/${filename}`;
  return {
    url: `${env.apiBaseUrl}/api/v1/uploads/files/${key}`,
    key,
  };
};

export const getLocalUploadPath = (folder: string, filename: string): string => {
  const safeFolder = ['profiles', 'resumes', 'jobs'].includes(folder) ? folder : '';
  const safeFile = path.basename(filename);
  if (!safeFolder || !safeFile) {
    throw new AppError(400, 'INVALID_PATH', 'Invalid file path');
  }
  return path.join(LOCAL_UPLOADS_DIR, safeFolder, safeFile);
};
