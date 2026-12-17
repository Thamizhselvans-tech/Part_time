import http from 'http';
import { AddressInfo } from 'net';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { io as ioClient, Socket } from 'socket.io-client';
import { createApp } from '../src/app';
import { initSocketServer } from '../src/services/socket.service';
import {
  clearTestDB,
  defaultLocation,
  registerUserHelper,
  setupTestDB,
  teardownTestDB,
} from './helpers';

const app = createApp();
let httpServer: http.Server;
let baseUrl: string;

describe('Chat Authorization & Real-time Socket.IO (Firestore)', () => {
  beforeAll(async () => {
    await setupTestDB();
    httpServer = http.createServer(app);
    initSocketServer(httpServer);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, () => {
        const addr = httpServer.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('requires an application before chat, blocks third-party access, and delivers real-time messages', async () => {
    const { res: emp1 } = await registerUserHelper(app, {
      email: 'chatemp1@example.com',
      phone: '+919877777771',
      role: 'employer',
      verified: true,
    });
    const emp1Token = emp1.body.data.accessToken;
    const emp1Id = emp1.body.data.user.id;

    const { res: emp2 } = await registerUserHelper(app, {
      email: 'chatemp2@example.com',
      phone: '+919877777772',
      role: 'employer',
    });
    const emp2Token = emp2.body.data.accessToken;

    const { res: wrk } = await registerUserHelper(app, {
      email: 'chatwrk@example.com',
      phone: '+919877777773',
      role: 'worker',
      verified: true,
    });
    const wrkToken = wrk.body.data.accessToken;
    const wrkId = wrk.body.data.user.id;

    const noAppChat = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ recipientId: wrkId });
    expect(noAppChat.status).toBe(403);

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        title: 'Delivery Partner',
        description: 'Local delivery partner needed.',
        category: 'Logistics',
        salary: { min: 18000, currency: 'INR' },
        salaryType: 'monthly',
        jobType: 'full-time',
        location: defaultLocation,
        deadline: new Date(Date.now() + 7 * 86400_000).toISOString(),
      });
    await request(app)
      .post(`/api/v1/applications/jobs/${jobRes.body.data.job.id}`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({});

    const convRes = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ recipientId: wrkId });
    expect(convRes.status).toBe(200);
    const convId = convRes.body.data.conversation.id;

    const intruderRead = await request(app)
      .get(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${emp2Token}`);
    expect(intruderRead.status).toBe(403);

    const intruderSend = await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${emp2Token}`)
      .send({ content: 'Intruder message' });
    expect(intruderSend.status).toBe(403);

    const wrkSocket: Socket = ioClient(baseUrl, { auth: { token: wrkToken } });
    const empSocket: Socket = ioClient(baseUrl, { auth: { token: emp1Token } });

    await Promise.all([
      new Promise<void>((resolve) => wrkSocket.on('connect', () => resolve())),
      new Promise<void>((resolve) => empSocket.on('connect', () => resolve())),
    ]);

    const receivedPromise = new Promise<{ content: string; senderId: string }>((resolve) => {
      wrkSocket.on('message:new', (msg) => resolve(msg));
    });

    await new Promise<void>((resolve) => {
      empSocket.emit('conversation:join', convId, () => resolve());
    });
    await new Promise<void>((resolve) => {
      wrkSocket.emit('conversation:join', convId, () => resolve());
    });

    empSocket.emit('message:send', { conversationId: convId, content: 'Hello from employer!' });

    const received = await receivedPromise;
    expect(received.content).toBe('Hello from employer!');
    expect(received.senderId).toBe(emp1Id);

    wrkSocket.disconnect();
    empSocket.disconnect();
  });
});
