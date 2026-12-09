import type { RoleName } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { hashSessionToken } from '../lib/ws.js';

export const SESSION_COOKIE_NAME = 'spc_session';

export async function authenticateSession(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      next();
      return;
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            role: true,
            doctor: { select: { id: true, isActive: true } },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      !session.user.isActive
    ) {
      next();
      return;
    }

    req.user = {
      id: session.user.id,
      username: session.user.username,
      email: session.user.email,
      fullName: session.user.fullName,
      roleId: session.user.roleId,
      roleName: session.user.role.name,
      doctorId: session.user.doctor?.id ?? null,
      sessionId: session.id,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  next();
}

export function requireRoles(...allowedRoles: RoleName[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.roleName)) {
      res.status(403).json({
        error: 'Access denied. You do not have permission to perform this action.',
      });
      return;
    }
    next();
  };
}

/**
 * CSRF protection for cookie-authenticated state-changing endpoints.
 * Validates Origin/Referer against allowed origins and the request's own Host.
 */
export function csrfOriginGuard(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }

  const origin = req.get('origin');
  const referer = req.get('referer');
  const host = req.get('host');
  const proto = req.protocol || 'http';

  const configuredOrigins = env.CLIENT_URL.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowedOrigins = new Set([
    ...configuredOrigins,
    `http://localhost:${env.PORT}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...(host ? [`${proto}://${host}`, `https://${host}`, `http://${host}`] : []),
  ]);

  if (origin && !allowedOrigins.has(origin)) {
    res.status(403).json({ error: 'Forbidden origin.' });
    return;
  }

  if (!origin && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowedOrigins.has(refOrigin)) {
        res.status(403).json({ error: 'Forbidden referer.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid referer header.' });
      return;
    }
  }

  next();
}
