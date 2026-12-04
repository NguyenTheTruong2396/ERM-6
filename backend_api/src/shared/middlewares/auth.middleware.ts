import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

/** Payload gắn vào req sau khi xác thực JWT thành công */
export interface JwtUserPayload {
  userId: number;
  roleId: number;
  email?: string | null;
  phoneNumber?: string | null;
  role?: string;
}

export type JwtPayload = JwtUserPayload;

/** Mở rộng Request để TypeScript biết có req.user */
declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
    }
  }
}

export function verifyJwtToken(token: string): JwtUserPayload | null {
  const secrets = [
    process.env.JWT_SECRET,
    'erm6_jwt_secret',
    'erm6_jwt_secret_key_2026_authentication',
  ].filter(Boolean) as string[];

  for (const secret of secrets) {
    try {
      return jwt.verify(token, secret) as JwtUserPayload;
    } catch {
      // Thử secret tiếp theo
    }
  }
  return null;
}

/**
 * Middleware xác thực JWT.
 * Header: Authorization: Bearer <token>
 * Thành công → gán req.user và gọi next().
 * Thất bại → trả 401.
 */
export const authenticateToken = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    res.status(401).json({ success: false, message: 'Missing authentication token.' });
    return;
  }

  const decoded = verifyJwtToken(token);
  if (decoded) {
    req.user = decoded;
    next();
    return;
  }

  res.status(401).json({ success: false, message: 'Invalid or expired token.' });
};

export const authMiddleware = authenticateToken;

/**
 * Middleware phân quyền theo roleId
 * Đặt sau authMiddleware / authenticateToken.
 */
export function authorizeRoles(...allowedRoleIds: number[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthenticated user.' });
      return;
    }

    if (!allowedRoleIds.includes(Number(req.user.roleId))) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to access this resource.',
      });
      return;
    }

    next();
  };
}
