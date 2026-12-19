import mongoose from 'mongoose';
import { env } from './env';

let memoryServer: { stop: () => Promise<boolean | void>; getUri: (dbName?: string) => string } | null = null;

export const connectDatabase = async (customUri?: string): Promise<void> => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  let uri = customUri || env.mongodbUri;

  if (!uri && (env.isDev || env.isTest)) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { MongoMemoryServer } = require('mongodb-memory-server') as {
      MongoMemoryServer: {
        create: (opts: unknown) => Promise<{
          stop: () => Promise<boolean | void>;
          getUri: (dbName?: string) => string;
        }>;
      };
    };
    const server = await MongoMemoryServer.create({
      binary: { version: '7.0.14' },
      instance: { dbName: 'workconnect' },
    });
    memoryServer = server;
    uri = server.getUri('workconnect');
    if (env.isDev) {
      console.warn('[DB] MONGODB_URI not set. Using local in-memory MongoDB fallback (development only).');
    }
  }

  if (!uri) {
    throw new Error('MONGODB_URI is required in production.');
  }

  await mongoose.connect(uri, {
    dbName: 'workconnect',
  });
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
