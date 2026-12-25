import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { firestore } from './config/firebase';
import { sanitizeRequest } from './middleware/sanitize';
import { apiRateLimiter } from './middleware/rateLimit';
import { errorHandler } from './middleware/errorHandler';
import { toIso } from './utils/firestoreHelpers';

import authRoutes from './routes/auth.routes';
import profileRoutes from './routes/profile.routes';
import jobRoutes from './routes/job.routes';
import applicationRoutes from './routes/application.routes';
import chatRoutes from './routes/chat.routes';
import notificationRoutes from './routes/notification.routes';
import uploadRoutes from './routes/upload.routes';
import reportRoutes from './routes/report.routes';
import adminRoutes from './routes/admin.routes';
import operationsRoutes from './routes/operations.routes';

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      status: 'ok',
      service: 'workconnect-backend',
      database: 'firestore',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1', apiRateLimiter);

  app.get('/api/v1/stats/public', async (_req, res, next) => {
    try {
      const [jobsSnap, usersSnap] = await Promise.all([
        firestore.collection('jobs').get(),
        firestore.collection('users').get(),
      ]);
      const now = new Date();
      const activeJobs = jobsSnap.docs.filter((d) => {
        const data = d.data();
        const dl = toIso(data.deadline);
        return ['open', 'active'].includes(data.status) && (!dl || new Date(dl) >= now);
      }).length;

      const users = usersSnap.docs.map((d) => d.data()).filter((u) => !u.isDeleted && (u.accountStatus || 'active') === 'active');
      const totalWorkers = users.filter((u) => u.role === 'worker').length;
      const totalEmployers = users.filter((u) => u.role === 'employer').length;

      res.status(200).json({
        success: true,
        data: { activeJobs, totalWorkers, totalEmployers },
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/profiles', profileRoutes);
  app.use('/api/v1/jobs', jobRoutes);
  app.use('/api/v1/applications', applicationRoutes);
  app.use('/api/v1/conversations', chatRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/uploads', uploadRoutes);
  app.use('/api/v1/operations', operationsRoutes);
  app.use('/api/v1', operationsRoutes);
  app.use('/api/v1', reportRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
};
