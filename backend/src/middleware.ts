import { Request, Response, NextFunction } from 'express';
import { Prisma, Role } from '@prisma/client';
import { verifyToken } from './auth';
import { ZodError } from 'zod';
import { prisma } from './prisma';

declare global { namespace Express { interface Request { user?: { id: string; email: string; role: Role } } } }
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const value = req.header('authorization');
  if (!value?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
  try { req.user = verifyToken(value.slice(7)); next(); } catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
export const requireRole = (...roles: Role[]) => (req: Request, res: Response, next: NextFunction) =>
  req.user && roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Insufficient permissions' });

export async function requireApprovedDoctor(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== Role.DOCTOR) return res.status(403).json({ error: 'A doctor account is required.' });
  try {
    const approved = await prisma.doctor.count({ where: { userId: req.user.id, verificationStatus: 'APPROVED' } });
    if (!approved) return res.status(403).json({ error: 'Your application must be approved before you can accept patients.', code: 'DOCTOR_REVIEW_REQUIRED' });
    next();
  } catch { res.status(503).json({ error: 'We could not check your application status. Please try again.' }); }
}
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') return res.status(413).json({ error: 'The document is too large. Choose a PDF, JPG or PNG up to 5 MB.' });
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Please check the highlighted fields.',
      details: err.issues.map((issue) => ({
        path: issue.path.map(String),
        message: issue.message,
      })),
    });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.map(String) : [];
    if (target.some((field) => field.includes('doctorId') || field.includes('startAt'))) {
      return res.status(409).json({ error: 'This schedule overlaps an existing slot.' });
    }
    const field = target.includes('phone') ? 'phone' : target.includes('iin') ? 'iin' : 'email';
    return res.status(409).json({
      error: 'This account detail is already registered.',
      details: [{ path: [field], message: `${field === 'phone' ? 'This phone number' : field === 'email' ? 'This email' : 'This IIN'} is already registered. Please use another one.` }],
    });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') {
    return res.status(409).json({ error: 'The schedule changed while it was being saved. Please try again.' });
  }
  if(err instanceof Error&&'status' in err&&err.status===409)return res.status(409).json({error:err.message});
  console.error('Request failed',{name:err instanceof Error?err.name:'UnknownError',code:err&&typeof err==='object'&&'code' in err?err.code:undefined});
  res.status(500).json({ error: 'Internal server error' });
}
