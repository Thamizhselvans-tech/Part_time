import { Response, NextFunction } from 'express';
import { paginationQuerySchema } from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { serializeDoc } from '../utils/firestoreHelpers';
import { buildPaginatedResult } from '../utils/pagination';
import { emitToConversation, emitToUser } from '../services/socket.service';
import { createAndDispatchNotification } from '../services/notification.service';

const makeParticipantKey = (idA: string, idB: string): string => {
  const sorted = [idA, idB].sort();
  return `${sorted[0]}_${sorted[1]}`;
};

export const createOrGetConversation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.uid;
    const { recipientId } = req.body as { recipientId: string };

    if (userId === recipientId) {
      throw new AppError(400, 'INVALID_PARTICIPANT', 'Cannot start a conversation with yourself');
    }

    const recipientSnap = await firestore.collection('users').doc(recipientId).get();
    if (
      !recipientSnap.exists ||
      recipientSnap.data()!.isDeleted ||
      (recipientSnap.data()!.accountStatus || 'active') !== 'active'
    ) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Recipient user not found');
    }

    const [block1, block2] = await Promise.all([
      firestore.collection('blockedUsers').doc(`${userId}_${recipientId}`).get(),
      firestore.collection('blockedUsers').doc(`${recipientId}_${userId}`).get(),
    ]);
    if (block1.exists || block2.exists) {
      throw new AppError(403, 'USER_BLOCKED', 'Cannot chat with a blocked user');
    }

    const [app1, app2] = await Promise.all([
      firestore
        .collection('applications')
        .where('workerId', '==', userId)
        .where('employerId', '==', recipientId)
        .limit(1)
        .get(),
      firestore
        .collection('applications')
        .where('workerId', '==', recipientId)
        .where('employerId', '==', userId)
        .limit(1)
        .get(),
    ]);

    if (app1.empty && app2.empty) {
      throw new AppError(
        403,
        'NO_APPLICATION_RELATIONSHIP',
        'A conversation can only be started after an application exists between worker and employer'
      );
    }

    const participantKey = makeParticipantKey(userId, recipientId);
    const convRef = firestore.collection('conversations').doc(participantKey);
    const convSnap = await convRef.get();

    if (!convSnap.exists) {
      await convRef.set({
        participants: [userId, recipientId],
        participantKey,
        unreadCounts: { [userId]: 0, [recipientId]: 0 },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const finalSnap = await convRef.get();
    const conv = serializeDoc<Record<string, unknown>>(finalSnap)!;
    const participantDocs = await Promise.all(
      [userId, recipientId].map((uid) => firestore.collection('users').doc(uid).get())
    );
    conv.participants = participantDocs.map((d) => {
      const u = serializeDoc<Record<string, unknown>>(d);
      return u ? { id: u.id, name: u.fullName || u.name, role: u.role, profileImage: u.profileImageUrl } : d.id;
    });

    res.status(200).json({ success: true, data: { conversation: conv } });
  } catch (err) {
    next(err);
  }
};

export const listMyConversations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore
      .collection('conversations')
      .where('participants', 'array-contains', req.user!.uid)
      .get();

    const items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const getMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.uid;
    const convRef = firestore.collection('conversations').doc(String(req.params.id));
    const convSnap = await convRef.get();

    if (!convSnap.exists) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    const participants = (convSnap.data()?.participants as string[] | undefined) || [];
    if (!participants.includes(userId)) {
      throw new AppError(403, 'FORBIDDEN', 'You are not a participant in this conversation');
    }

    const parsed = paginationQuerySchema.parse(req.query);
    const msgSnap = await convRef.collection('messages').get();
    const items = msgSnap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const sendMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.uid;
    const { content } = req.body as { content: string };

    const convRef = firestore.collection('conversations').doc(String(req.params.id));
    const convSnap = await convRef.get();
    if (!convSnap.exists) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    const participants = (convSnap.data()?.participants as string[] | undefined) || [];
    if (!participants.includes(userId)) {
      throw new AppError(403, 'FORBIDDEN', 'You are not a participant in this conversation');
    }

    const otherParticipant = participants.find((p) => p !== userId);
    if (!otherParticipant) {
      throw new AppError(400, 'INVALID_CONVERSATION', 'Conversation is missing the other participant');
    }

    const [block1, block2] = await Promise.all([
      firestore.collection('blockedUsers').doc(`${userId}_${otherParticipant}`).get(),
      firestore.collection('blockedUsers').doc(`${otherParticipant}_${userId}`).get(),
    ]);
    if (block1.exists || block2.exists) {
      throw new AppError(403, 'USER_BLOCKED', 'Cannot message a blocked user');
    }

    const msgRef = convRef.collection('messages').doc();
    const nowIso = new Date().toISOString();
    await msgRef.set({
      conversationId: convRef.id,
      senderId: userId,
      content,
      readAt: null,
      createdAt: serverTimestamp(),
    });

    const currentUnread = (convSnap.data()?.unreadCounts as Record<string, number> | undefined) || {};
    await convRef.update({
      lastMessage: {
        content,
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
      content,
      readAt: null,
      createdAt: nowIso,
    };

    emitToConversation(convRef.id, 'message:new', messageDto);
    emitToUser(otherParticipant, 'message:new', messageDto);

    await createAndDispatchNotification({
      userId: otherParticipant,
      title: `New message from ${req.user!.name}`,
      message: content.slice(0, 100),
      type: 'new_message',
      relatedId: convRef.id,
    });

    res.status(201).json({ success: true, data: { message: messageDto } });
  } catch (err) {
    next(err);
  }
};

export const markConversationRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.uid;
    const convRef = firestore.collection('conversations').doc(String(req.params.id));
    const convSnap = await convRef.get();

    if (!convSnap.exists) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }
    const participants = (convSnap.data()?.participants as string[] | undefined) || [];
    if (!participants.includes(userId)) {
      throw new AppError(403, 'FORBIDDEN', 'You are not a participant in this conversation');
    }

    const nowIso = new Date().toISOString();
    const unread = await convRef.collection('messages').where('readAt', '==', null).get();
    const batch = firestore.batch();
    unread.docs.forEach((doc) => {
      if (doc.data().senderId !== userId) {
        batch.update(doc.ref, { readAt: serverTimestamp() });
      }
    });
    batch.update(convRef, { [`unreadCounts.${userId}`]: 0 });
    await batch.commit();

    emitToConversation(convRef.id, 'message:read', {
      conversationId: convRef.id,
      readBy: userId,
      readAt: nowIso,
    });

    res.status(200).json({ success: true, message: 'Conversation marked as read' });
  } catch (err) {
    next(err);
  }
};
