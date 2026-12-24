import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { admins } from '../db/schema.ts';

export interface AdminRecord {
  id: number;
  uid: string | null;
  email: string;
  displayName: string;
  role: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  adminRecord?: AdminRecord;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token.' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session.' });
    return;
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, async () => {
    const email = req.user?.email?.toLowerCase().trim();
    if (!email) {
      res.status(403).json({ error: 'Forbidden: No verified email on account.' });
      return;
    }

    try {
      const existing = await db
        .select()
        .from(admins)
        .where(eq(admins.email, email))
        .limit(1);

      let adminRow = existing[0];

      // Bootstrap check: if NO admins exist yet in the database, allow only the configured owner email
      if (!adminRow) {
        const allAdmins = await db.select({ id: admins.id }).from(admins).limit(1);
        const ownerEmail = (process.env['ADMIN_OWNER_EMAIL'] || 'gor245235@gmail.com')
          .toLowerCase()
          .trim();

        if (allAdmins.length === 0 && email === ownerEmail) {
          const inserted = await db
            .insert(admins)
            .values({
              uid: req.user!.uid,
              email,
              displayName: req.user?.name || 'Pune Vibes Owner',
              role: 'owner',
              isActive: true,
            })
            .onConflictDoUpdate({
              target: admins.email,
              set: {
                uid: req.user!.uid,
                isActive: true,
              },
            })
            .returning();
          adminRow = inserted[0];
        }
      } else if (!adminRow.uid && req.user?.uid) {
        const updated = await db
          .update(admins)
          .set({
            uid: req.user.uid,
            displayName: adminRow.displayName || req.user?.name || 'Cafe Admin',
          })
          .where(eq(admins.id, adminRow.id))
          .returning();
        adminRow = updated[0];
      }

      if (!adminRow || !adminRow.isActive) {
        res.status(403).json({
          error: 'Forbidden: This account is not authorized to access the Pune Vibes Admin Dashboard.',
        });
        return;
      }

      req.adminRecord = {
        id: adminRow.id,
        uid: adminRow.uid,
        email: adminRow.email,
        displayName: adminRow.displayName,
        role: adminRow.role,
        isActive: adminRow.isActive,
      };
      next();
    } catch (error) {
      console.error('Admin verification database error:', error);
      res.status(500).json({ error: 'Unable to verify admin authorization.' });
    }
  });
};

export const requireOwnerOrManager = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAdmin(req, res, async () => {
    const role = req.adminRecord?.role;
    if (role !== 'owner' && role !== 'manager') {
      res.status(403).json({
        error: 'Forbidden: Only Admin Owners or Managers can access Account Center controls.',
      });
      return;
    }
    next();
  });
};
