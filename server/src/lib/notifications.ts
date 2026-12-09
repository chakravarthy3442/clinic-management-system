import type { NotificationCategory, RoleName } from '@prisma/client';
import { prisma } from './prisma.js';
import { broadcastEvent } from './ws.js';

interface CreateNotificationInput {
  recipientUserId?: string | null;
  recipientRole?: RoleName | null;
  title: string;
  message: string;
  category: NotificationCategory;
  referenceType?: string;
  referenceId?: string;
}

export async function createNotification(input: CreateNotificationInput) {
  const notification = await prisma.notification.create({
    data: {
      recipientUserId: input.recipientUserId ?? null,
      recipientRole: input.recipientRole ?? null,
      title: input.title,
      message: input.message,
      category: input.category,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
    },
  });

  broadcastEvent(
    'notification:created',
    {
      id: notification.id,
      title: notification.title,
      message: notification.message,
      category: notification.category,
      recipientRole: notification.recipientRole,
    },
    input.recipientRole ? [input.recipientRole] : undefined,
    input.recipientUserId ?? undefined
  );

  return notification;
}
