import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { sendMessageSchema } from '@workconnect/shared';
import { env } from '../config/env';
import { firebaseAuth, firestore, serverTimestamp } from '../config/firebase';
import { verifyAccessToken } from '../utils/crypto';
import { createAndDispatchNotification } from './notification.service';

let ioInstance: Server | null = null;

interface AuthenticatedSocket extends Socket {
  userId?: string;
}

const resolveSocketUserId = async (token: string): Promise<string> => {
  try {
    const decoded = await firebaseAuth.verifyIdToken(token);
    return decoded.uid;
  } catch {
    const payload = verifyAccessToken(token);
    return payload.sub;
  }
};

export const initSocketServer = (httpServer: HttpServer): Server => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.authorization?.replace('Bearer ', '') ?? '');

      if (!token) {
        next(new Error('Authentication required'));
        return;
      }

      const uid = await resolveSocketUserId(token);
      const userSnap = await firestore.collection('users').doc(uid).get();
      if (!userSnap.exists) {
        next(new Error('Account unavailable'));
        return;
      }
      const userData = userSnap.data()!;
      if (userData.isDeleted || userData.accountStatus !== 'active') {
        next(new Error('Account unavailable'));
        return;
      }

      socket.userId = uid;
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    const userId = socket.userId;
    if (!userId) {
      socket.disconnect();
      return;
    }

    socket.join(`user:${userId}`);

    socket.on('conversation:join', async (conversationId: string, ack?: (res: unknown) => void) => {
      try {
        const convSnap = await firestore.collection('conversations').doc(conversationId).get();
        const participants = (convSnap.data()?.participants as string[] | undefined) || [];
        if (!convSnap.exists || !participants.includes(userId)) {
          ack?.({ success: false, error: 'Unauthorized or conversation not found' });
          return;
        }
        socket.join(`conversation:${conversationId}`);
        ack?.({ success: true });
      } catch {
        ack?.({ success: false, error: 'Failed to join conversation' });
      }
    });

    socket.on(
      'message:send',
      async (
        payload: { conversationId: string; content: string },
        ack?: (res: unknown) => void
      ) => {
        try {
          const parsed = sendMessageSchema.safeParse({ content: payload?.content });
          if (!parsed.success) {
            ack?.({ success: false, error: 'Invalid message content' });
            return;
          }

          const convRef = firestore.collection('conversations').doc(payload?.conversationId);
          const convSnap = await convRef.get();
          const participants = (convSnap.data()?.participants as string[] | undefined) || [];
          if (!convSnap.exists || !participants.includes(userId)) {
            ack?.({ success: false, error: 'Unauthorized or conversation not found' });
            return;
          }

          const otherParticipant = participants.find((p) => p !== userId);
          if (!otherParticipant) {
            ack?.({ success: false, error: 'Invalid conversation participants' });
            return;
          }

          const [block1, block2] = await Promise.all([
            firestore.collection('blockedUsers').doc(`${userId}_${otherParticipant}`).get(),
            firestore.collection('blockedUsers').doc(`${otherParticipant}_${userId}`).get(),
          ]);
          if (block1.exists || block2.exists) {
            ack?.({ success: false, error: 'Cannot message a blocked user' });
            return;
          }

          const msgRef = convRef.collection('messages').doc();
          const nowIso = new Date().toISOString();
          await msgRef.set({
            conversationId: convRef.id,
            senderId: userId,
            content: parsed.data.content,
            readAt: null,
            createdAt: serverTimestamp(),
          });

          const currentUnread = (convSnap.data()?.unreadCounts as Record<string, number> | undefined) || {};
          await convRef.update({
            lastMessage: {
              content: parsed.data.content,
              senderId: userId,
              sentAt: serverTimestamp(),
            },
            [`unreadCounts.${otherParticipant}`]: (currentUnread[otherParticipant] || 0) + 1,
            updatedAt: serverTimestamp(),
          });

          const messageDto = {
            id: msgRef.id,
            conversationId: convRef.id,
            senderId: userId,
            content: parsed.data.content,
            readAt: null,
            createdAt: nowIso,
          };

          io.to(`conversation:${convRef.id}`).emit('message:new', messageDto);
          io.to(`user:${otherParticipant}`).emit('message:new', messageDto);

          await createAndDispatchNotification({
            userId: otherParticipant,
            title: 'New Message',
            message: parsed.data.content.slice(0, 100),
            type: 'new_message',
            relatedId: convRef.id,
          });

          ack?.({ success: true, data: messageDto });
        } catch {
          ack?.({ success: false, error: 'Failed to send message' });
        }
      }
    );

    socket.on('message:read', async (conversationId: string, ack?: (res: unknown) => void) => {
      try {
        const convRef = firestore.collection('conversations').doc(conversationId);
        const convSnap = await convRef.get();
        const participants = (convSnap.data()?.participants as string[] | undefined) || [];
        if (!convSnap.exists || !participants.includes(userId)) {
          ack?.({ success: false, error: 'Unauthorized' });
          return;
        }

        const now = new Date().toISOString();
        const unreadMsgs = await convRef
          .collection('messages')
          .where('readAt', '==', null)
          .get();

        const batch = firestore.batch();
        unreadMsgs.docs.forEach((doc) => {
          if (doc.data().senderId !== userId) {
            batch.update(doc.ref, { readAt: serverTimestamp() });
          }
        });
        batch.update(convRef, { [`unreadCounts.${userId}`]: 0 });
        await batch.commit();

        io.to(`conversation:${conversationId}`).emit('message:read', {
          conversationId,
          readBy: userId,
          readAt: now,
        });
        ack?.({ success: true });
      } catch {
        ack?.({ success: false, error: 'Failed to mark messages read' });
      }
    });
  });

  ioInstance = io;
  return io;
};

export const emitToUser = (userId: string, event: string, data: unknown): void => {
  if (ioInstance) {
    ioInstance.to(`user:${userId}`).emit(event, data);
  }
};

export const emitToConversation = (conversationId: string, event: string, data: unknown): void => {
  if (ioInstance) {
    ioInstance.to(`conversation:${conversationId}`).emit(event, data);
  }
};
