import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { firebaseStorage, firestore, serverTimestamp } from '../config/firebase';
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

const FIRESTORE_MEDIA_COLLECTION = 'mediaAssets';
const MAX_SINGLE_DOC_BYTES = 650 * 1024;
const CHUNK_BYTES = 600 * 1024;

const toMediaDocId = (folder: string, filename: string): string =>
  `${folder}_${path.basename(filename)}`.replace(/[^a-zA-Z0-9._-]/g, '_');

const saveToFirestoreMedia = async (
  folder: string,
  filename: string,
  buffer: Buffer,
  contentType: string
): Promise<UploadResult> => {
  const docId = toMediaDocId(folder, filename);
  const docRef = firestore.collection(FIRESTORE_MEDIA_COLLECTION).doc(docId);

  if (buffer.length <= MAX_SINGLE_DOC_BYTES) {
    await docRef.set({
      folder,
      filename,
      contentType,
      sizeBytes: buffer.length,
      chunkCount: 0,
      dataBase64: buffer.toString('base64'),
      createdAt: serverTimestamp(),
    });
  } else {
    const totalChunks = Math.ceil(buffer.length / CHUNK_BYTES);
    await docRef.set({
      folder,
      filename,
      contentType,
      sizeBytes: buffer.length,
      chunkCount: totalChunks,
      createdAt: serverTimestamp(),
    });
    for (let i = 0; i < totalChunks; i += 1) {
      const slice = buffer.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
      await docRef.collection('chunks').doc(String(i)).set({
        index: i,
        dataBase64: slice.toString('base64'),
      });
    }
  }

  const key = `${folder}/${filename}`;
  return {
    url: `${env.apiBaseUrl}/api/v1/uploads/files/${key}`,
    key,
  };
};

export const readFromFirestoreMedia = async (
  folder: string,
  filename: string
): Promise<{ buffer: Buffer; contentType: string } | null> => {
  const safeFolder = ['profiles', 'resumes', 'jobs'].includes(folder) ? folder : '';
  const safeFile = path.basename(filename);
  if (!safeFolder || !safeFile) return null;

  const docId = toMediaDocId(safeFolder, safeFile);
  const docRef = firestore.collection(FIRESTORE_MEDIA_COLLECTION).doc(docId);
  const snap = await docRef.get();
  if (!snap.exists) return null;

  const data = snap.data() as {
    contentType?: string;
    dataBase64?: string;
    chunkCount?: number;
  };
  const contentType = data.contentType || 'application/octet-stream';

  if (data.dataBase64) {
    return { buffer: Buffer.from(data.dataBase64, 'base64'), contentType };
  }

  const chunkCount = Number(data.chunkCount || 0);
  if (chunkCount <= 0) return null;

  const chunksSnap = await docRef.collection('chunks').orderBy('index', 'asc').get();
  if (chunksSnap.empty) return null;
  const parts = chunksSnap.docs.map((d) => Buffer.from(String(d.data().dataBase64 || ''), 'base64'));
  return { buffer: Buffer.concat(parts), contentType };
};

const deleteFromFirestoreMedia = async (key: string): Promise<void> => {
  const parts = key.split('/').filter(Boolean);
  if (parts.length < 2) return;
  const folder = ['profiles', 'resumes', 'jobs'].includes(parts[0]) ? parts[0] : 'jobs';
  const filename = parts[parts.length - 1];
  const docId = toMediaDocId(folder, filename);
  const docRef = firestore.collection(FIRESTORE_MEDIA_COLLECTION).doc(docId);
  const chunksSnap = await docRef.collection('chunks').get().catch(() => null);
  if (chunksSnap && !chunksSnap.empty) {
    await Promise.all(chunksSnap.docs.map((d) => d.ref.delete().catch(() => null)));
  }
  await docRef.delete().catch(() => null);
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

  const resolvedMime =
    contentType || (resourceType === 'image' ? 'image/jpeg' : 'application/octet-stream');
  const safeBaseFolder = ['profiles', 'resumes', 'jobs'].includes(folder.split('/')[0])
    ? folder.split('/')[0]
    : 'jobs';

  // Use Firebase Storage when available; fall back to Firestore mediaAssets on Spark plan
  if (env.isProd || process.env.FIREBASE_STORAGE_BUCKET) {
    try {
      const bucket = firebaseStorage.bucket();
      const filename = sanitizeFilename(originalName);
      const objectPath = `${folder}/${filename}`.replace(/\/+/g, '/');
      const token = crypto.randomBytes(16).toString('hex');
      const file = bucket.file(objectPath);
      await file.save(buffer, {
        metadata: {
          contentType: resolvedMime,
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
      const filename = sanitizeFilename(originalName);
      return saveToFirestoreMedia(safeBaseFolder, filename, buffer, resolvedMime);
    }
  }

  // Development/test local disk fallback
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
  await deleteFromFirestoreMedia(key);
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
