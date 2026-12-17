import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { initSocketServer } from './services/socket.service';

const startServer = async () => {
  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.port, () => {
    console.info(`[WorkConnect] Backend running on http://localhost:${env.port} (${env.nodeEnv}, Firestore)`);
  });

  const shutdown = () => {
    console.info('[WorkConnect] Shutting down...');
    httpServer.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

startServer().catch((err) => {
  console.error('[WorkConnect] Failed to start server:', err);
  process.exit(1);
});
