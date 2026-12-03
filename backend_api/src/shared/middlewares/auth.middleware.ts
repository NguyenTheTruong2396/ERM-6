import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface JwtUserPayload {
  userId: number;
  roleId: number;
  email?: string | null;
  phoneNumber?: string | null;
  role?: string;
}

export type JwtPayload = JwtUserPayload;

declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
    }
  }
}

export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token is required!',
    });
  }

  const secrets = [
    process.env.JWT_SECRET,
    'erm6_jwt_secret',
    'erm6_jwt_secret_key_2026_authentication',
  ].filter(Boolean) as string[];

  for (const secret of secrets) {
    try {
      const decoded = jwt.verify(token, secret) as JwtUserPayload;
      req.user = decoded;
      return next();
    } catch {
      // Thử secret tiếp theo
    }
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid or expired token!',
  });
};

export const authMiddleware = authenticateToken;

export const authorizeRoles = (...allowedRoles: number[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized!',
      });
    }

    if (!allowedRoles.includes(Number(req.user.roleId))) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to access this resource!',
      });
    }

    return next();
  };
};