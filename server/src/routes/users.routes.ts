import type { RoleName } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generateSequentialCode } from '../lib/codes.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('ADMIN'));

const createUserSchema = z.object({
  username: z.string().trim().min(3),
  email: z.string().trim().email(),
  password: z.string().min(8),
  fullName: z.string().trim().min(2),
  phone: z.string().trim().optional(),
  roleName: z.enum(['ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST', 'THERAPIST']),
  department: z.string().trim().optional(),
  designation: z.string().trim().optional(),
  qualification: z.string().trim().optional(),
  experienceYears: z.coerce.number().int().min(0).optional(),
  address: z.string().trim().optional(),
  specialization: z.string().trim().optional(),
  registrationNumber: z.string().trim().optional(),
  consultationFee: z.coerce.number().min(0).optional(),
});

router.get('/roles', async (_req, res, next) => {
  try {
    const roles = await prisma.role.findMany({ orderBy: { name: 'asc' } });
    res.json({ roles });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const roleFilter = req.query.role as RoleName | undefined;
    const search = (req.query.search as string | undefined)?.trim();

    const users = await prisma.user.findMany({
      where: {
        ...(roleFilter ? { role: { name: roleFilter } } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { username: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        role: true,
        staffProfile: true,
        doctor: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      users: users.map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        role: u.role,
        staffProfile: u.staffProfile,
        doctor: u.doctor,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = createUserSchema.parse(req.body);
    const role = await prisma.role.findUnique({ where: { name: data.roleName } });
    if (!role) {
      res.status(400).json({ error: 'Selected role does not exist.' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const staffCode = await generateSequentialCode('SPC-STF-', 3, async (p) => {
      const last = await prisma.staffProfile.findFirst({
        where: { staffCode: { startsWith: p } },
        orderBy: { staffCode: 'desc' },
        select: { staffCode: true },
      });
      return last?.staffCode ?? null;
    });

    const doctorCode =
      data.roleName === 'DOCTOR'
        ? await generateSequentialCode('SPC-D-', 3, async (p) => {
            const last = await prisma.doctor.findFirst({
              where: { doctorCode: { startsWith: p } },
              orderBy: { doctorCode: 'desc' },
              select: { doctorCode: true },
            });
            return last?.doctorCode ?? null;
          })
        : null;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: data.username,
          email: data.email.toLowerCase(),
          passwordHash,
          fullName: data.fullName,
          phone: data.phone,
          roleId: role.id,
        },
        include: { role: true },
      });

      await tx.staffProfile.create({
        data: {
          staffCode,
          userId: user.id,
          department: data.department ?? data.roleName,
          designation: data.designation ?? role.displayName,
          qualification: data.qualification,
          experienceYears: data.experienceYears ?? 0,
          phone: data.phone,
          address: data.address,
        },
      });

      if (data.roleName === 'DOCTOR' && doctorCode) {
        await tx.doctor.create({
          data: {
            doctorCode,
            userId: user.id,
            fullName: data.fullName,
            qualification: data.qualification || 'BAMS',
            specialization: data.specialization || 'General Ayurveda & Panchakarma',
            experienceYears: data.experienceYears ?? 0,
            registrationNumber: data.registrationNumber,
            phone: data.phone || '',
            email: data.email.toLowerCase(),
            address: data.address,
            consultationFee: data.consultationFee ?? 500,
          },
        });
      }

      return user;
    });

    await logAudit({
      req,
      action: 'ACCOUNT_CREATED',
      entityType: 'User',
      entityId: created.id,
      summary: `Created ${data.roleName} account for ${created.fullName} (${created.email})`,
    });

    res.status(201).json({
      user: {
        id: created.id,
        username: created.username,
        email: created.email,
        fullName: created.fullName,
        phone: created.phone,
        isActive: created.isActive,
        role: created.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  phone: z.string().trim().optional(),
  isActive: z.boolean().optional(),
  roleName: z.enum(['ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST', 'THERAPIST']).optional(),
  department: z.string().trim().optional(),
  designation: z.string().trim().optional(),
  qualification: z.string().trim().optional(),
  experienceYears: z.coerce.number().int().min(0).optional(),
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    const data = updateUserSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (id === req.user!.id && data.isActive === false) {
      res.status(400).json({ error: 'You cannot deactivate your own active admin account.' });
      return;
    }

    let roleId = existing.roleId;
    if (data.roleName && data.roleName !== existing.role.name) {
      const targetRole = await prisma.role.findUnique({ where: { name: data.roleName } });
      if (!targetRole) {
        res.status(400).json({ error: 'Target role not found.' });
        return;
      }
      roleId = targetRole.id;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id },
        data: {
          fullName: data.fullName,
          phone: data.phone,
          isActive: data.isActive,
          roleId,
        },
        include: { role: true, staffProfile: true },
      });

      if (data.isActive === false) {
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      if (u.staffProfile) {
        await tx.staffProfile.update({
          where: { userId: id },
          data: {
            department: data.department,
            designation: data.designation,
            qualification: data.qualification,
            experienceYears: data.experienceYears,
            phone: data.phone,
          },
        });
      }

      return u;
    });

    await logAudit({
      req,
      action:
        data.roleName && data.roleName !== existing.role.name
          ? 'PERMISSION_ROLE_CHANGED'
          : data.isActive === false
            ? 'ACCOUNT_DEACTIVATED'
            : 'ACCOUNT_UPDATED',
      entityType: 'User',
      entityId: id,
      summary: `Updated account ${updated.email} (Role: ${updated.role.name}, Active: ${updated.isActive})`,
    });

    res.json({
      user: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        isActive: updated.isActive,
        role: updated.role,
        staffProfile: updated.staffProfile,
      },
    });
  } catch (err) {
    next(err);
  }
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8),
});

router.post('/:id/reset-password', async (req, res, next) => {
  try {
    const id = req.params.id;
    const { newPassword } = resetPasswordSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(newPassword, 12);

    const user = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { passwordHash },
        select: { id: true, email: true, fullName: true },
      });
      await tx.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return updated;
    });

    await logAudit({
      req,
      action: 'PASSWORD_RESET_BY_ADMIN',
      entityType: 'User',
      entityId: user.id,
      summary: `Admin reset password for ${user.fullName} (${user.email})`,
    });

    res.json({ message: 'Password reset successfully and active sessions revoked.' });
  } catch (err) {
    next(err);
  }
});

export default router;
