import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

const getJwtSecret = (key: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET', devFallback: string): string => {
  const val = process.env[key];
  if (val && val.length >= 16) return val;
  if (nodeEnv === 'production') {
    throw new Error(`Missing or weak required environment variable: ${key}`);
  }
  return devFallback;
};

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  isDev: nodeEnv === 'development',
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT || 5000),
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:5173',
  apiBaseUrl: process.env.API_BASE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5000',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtAccessSecret: getJwtSecret('JWT_ACCESS_SECRET', 'dev-workconnect-access-secret-key-min-32'),
  jwtRefreshSecret: getJwtSecret('JWT_REFRESH_SECRET', 'dev-workconnect-refresh-secret-key-min-32'),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:8081')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    isConfigured: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    ),
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'WorkConnect <no-reply@workconnect.local>',
    isConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
  },
  expoAccessToken: process.env.EXPO_ACCESS_TOKEN || '',
} as const;
