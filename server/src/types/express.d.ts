import type { RoleName } from '@prisma/client';

declare global {
  namespace Express {
    interface UserContext {
      id: string;
      username: string;
      email: string;
      fullName: string;
      roleId: string;
      roleName: RoleName;
      doctorId: string | null;
      sessionId: string;
    }

    interface Request {
      user?: UserContext;
    }
  }
}

export {};
