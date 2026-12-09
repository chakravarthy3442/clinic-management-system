import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { logAudit } from '../lib/audit.js';
import { prisma } from '../lib/prisma.js';
import { hashSessionToken } from '../lib/ws.js';
import { requireAuth, SESSION_COOKIE_NAME } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait a few minutes and try again.' },
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

function getRedirectPath(roleName: string): string {
  switch (roleName) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'RECEPTIONIST':
      return '/receptionist/dashboard';
    case 'DOCTOR':
      return '/doctor/dashboard';
    default:
      return '/login';
  }
}

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const identifier = parsed.identifier.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: parsed.identifier }],
      },
      include: {
        role: true,
        doctor: true,
        staffProfile: true,
      },
    });

    if (!user) {
      await logAudit({
        req,
        actorEmail: parsed.identifier,
        action: 'LOGIN_FAILED',
        entityType: 'Auth',
        summary: `Failed login attempt for unknown identifier ${parsed.identifier}`,
      });
      res.status(401).json({ error: 'Invalid username/email or password.' });
      return;
    }

    if (!user.isActive) {
      await logAudit({
        req,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role.name,
        action: 'LOGIN_BLOCKED_INACTIVE',
        entityType: 'Auth',
        summary: `Blocked login for deactivated account ${user.email}`,
      });
      res.status(403).json({
        error: 'Your account has been deactivated. Please contact the clinic administrator.',
      });
      return;
    }

    const passwordValid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!passwordValid) {
      await logAudit({
        req,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role.name,
        action: 'LOGIN_FAILED',
        entityType: 'Auth',
        summary: `Invalid password attempt for ${user.email}`,
      });
      res.status(401).json({ error: 'Invalid username/email or password.' });
      return;
    }

    if (!['ADMIN', 'RECEPTIONIST', 'DOCTOR'].includes(user.role.name)) {
      res.status(403).json({
        error: 'This account does not have an active dashboard portal assigned.',
      });
      return;
    }

    const settings = await prisma.clinicSettings.findUnique({ where: { id: 1 } });
    const sessionMinutes = settings?.sessionTimeoutMinutes ?? env.SESSION_TTL_HOURS * 60;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const ttlMs = parsed.rememberMe
      ? env.SESSION_REMEMBER_DAYS * 24 * 60 * 60 * 1000
      : sessionMinutes * 60 * 1000;
    const expiresAt = new Date(Date.now() + ttlMs);

    await prisma.$transaction([
      prisma.session.create({
        data: {
          tokenHash,
          userId: user.id,
          rememberMe: parsed.rememberMe,
          expiresAt,
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    res.cookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: expiresAt,
      path: '/',
    });

    await logAudit({
      req,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role.name,
      action: 'LOGIN_SUCCESS',
      entityType: 'Auth',
      entityId: user.id,
      summary: `${user.fullName} (${user.role.name}) logged in`,
    });

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role.name,
        roleDisplayName: user.role.displayName,
        doctor: user.doctor,
        staffProfile: user.staffProfile,
      },
      redirectTo: getRedirectPath(user.role.name),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (rawToken) {
      const tokenHash = hashSessionToken(rawToken);
      await prisma.session.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    if (req.user) {
      await logAudit({
        req,
        action: 'LOGOUT',
        entityType: 'Auth',
        entityId: req.user.id,
        summary: `${req.user.fullName} (${req.user.roleName}) logged out`,
      });
    }

    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
});

router.get('/session', async (req, res, next) => {
  try {
    if (!req.user) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        role: true,
        doctor: true,
        staffProfile: true,
      },
    });
    if (!user || !user.isActive) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({
      authenticated: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role.name,
        roleDisplayName: user.role.displayName,
        doctor: user.doctor,
        staffProfile: user.staffProfile,
      },
      redirectTo: getRedirectPath(user.role.name),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        role: true,
        doctor: true,
        staffProfile: true,
      },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Session is no longer active.' });
      return;
    }

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role.name,
        roleDisplayName: user.role.displayName,
        doctor: user.doctor,
        staffProfile: user.staffProfile,
      },
      redirectTo: getRedirectPath(user.role.name),
    });
  } catch (err) {
    next(err);
  }
});

const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or username is required'),
});

router.post('/forgot-password', loginLimiter, async (req, res, next) => {
  try {
    const { identifier } = forgotPasswordSchema.parse(req.body);
    await logAudit({
      req,
      actorEmail: identifier,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'Auth',
      summary: `Password reset request submitted for ${identifier}`,
    });
    res.json({
      message:
        'Your password reset request has been logged. For healthcare security, please contact the Clinic Administrator to issue a verified temporary password.',
    });
  } catch (err) {
    next(err);
  }
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(6).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const updateData: { fullName?: string; phone?: string; passwordHash?: string } = {};
    if (body.fullName) updateData.fullName = body.fullName;
    if (body.phone) updateData.phone = body.phone;

    if (body.newPassword) {
      if (!body.currentPassword) {
        res.status(400).json({ error: 'Current password is required to set a new password.' });
        return;
      }
      const ok = await bcrypt.compare(body.currentPassword, user.passwordHash);
      if (!ok) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      updateData.passwordHash = await bcrypt.hash(body.newPassword, 12);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: { id: true, fullName: true, phone: true, email: true, username: true },
    });

    await logAudit({
      req,
      action: body.newPassword ? 'SELF_PASSWORD_CHANGED' : 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: user.id,
      summary: `${user.fullName} updated their profile`,
    });

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
