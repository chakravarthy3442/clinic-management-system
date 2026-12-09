import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { prisma } from './prisma.js';

interface AuditInput {
  req?: Request;
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  details?: Prisma.InputJsonValue;
}

export async function logAudit(input: AuditInput): Promise<void> {
  try {
    const user = input.req?.user;
    await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? user?.id ?? null,
        actorEmail: input.actorEmail ?? user?.email ?? null,
        actorRole: input.actorRole ?? user?.roleName ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        details: input.details ?? undefined,
        ipAddress: input.req?.ip ?? null,
        userAgent: input.req?.get('user-agent') ?? null,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
