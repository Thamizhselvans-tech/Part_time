import { NotificationType } from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { env } from '../config/env';
import { emitToUser } from './socket.service';

interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedId?: string;
  link?: string;
  broadcastId?: string;
  targetGroup?: string;
  sentByAdmin?: boolean;
}

const sendExpoPushNotifications = async (
  tokens: string[],
  title: string,
  body: string,
  data: Record<string, unknown>
): Promise<void> => {
  const expoTokens = tokens.filter(
    (t) => t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken[')
  );
  if (expoTokens.length === 0 || env.isTest) {
    return;
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    };
    if (env.expoAccessToken) {
      headers.Authorization = `Bearer ${env.expoAccessToken}`;
    }

    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers,
      body: JSON.stringify(
        expoTokens.map((to) => ({
          to,
          sound: 'default',
          title,
          body,
          data,
        }))
      ),
    });
  } catch (err) {
    if (env.isDev) {
      console.warn('[Push] Failed to send Expo push notification:', err);
    }
  }
};

export const createAndDispatchNotification = async (
  input: CreateNotificationInput
): Promise<string> => {
  const ref = firestore.collection('notifications').doc();
  const nowIso = new Date().toISOString();

  await ref.set({
    userId: input.userId,
    title: input.title,
    message: input.message,
    type: input.type,
    relatedId: input.relatedId || null,
    ...(input.link ? { link: input.link } : {}),
    ...(input.broadcastId ? { broadcastId: input.broadcastId } : {}),
    ...(input.targetGroup ? { targetGroup: input.targetGroup } : {}),
    ...(input.sentByAdmin ? { sentByAdmin: true } : {}),
    isRead: false,
    createdAt: serverTimestamp(),
  });

  emitToUser(input.userId, 'notification:new', {
    id: ref.id,
    title: input.title,
    message: input.message,
    type: input.type,
    relatedId: input.relatedId,
    ...(input.link ? { link: input.link } : {}),
    isRead: false,
    createdAt: nowIso,
  });

  const tokenSnaps = await firestore
    .collection('deviceTokens')
    .where('userId', '==', input.userId)
    .where('isActive', '==', true)
    .get();

  if (!tokenSnaps.empty) {
    const tokens = tokenSnaps.docs.map((d) => String(d.data().token || '')).filter(Boolean);
    await sendExpoPushNotifications(tokens, input.title, input.message, {
      type: input.type,
      relatedId: input.relatedId,
      ...(input.link ? { link: input.link } : {}),
      notificationId: ref.id,
    });
  }

  return ref.id;
};
