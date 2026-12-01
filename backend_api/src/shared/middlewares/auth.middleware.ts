import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

/** Payload gắn vào req sau khi xác thực JWT thành công */
export interface JwtPayload {
  userId: number;
  roleId: number;
  email?: string;
  phoneNumber?: string;
}

/** Mở rộng Request để TypeScript biết có req.user */
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

/**
 * Middleware xác thực JWT.
 * Header: Authorization: Bearer <token>
 * Thành công → gán req.user và gọi next().
 * Thất bại → trả 401.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    res.status(401).json({ success: false, message: 'Missing authentication token.' });
    return;
  }

  try {
    const secret = process.env.JWT_SECRET || 'erm6_jwt_secret_key_2026_authentication';
    const decoded = jwt.verify(token, secret) as JwtPayload;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
}
=======
export interface JwtUserPayload {
  userId: number;
  roleId: number;
  email?: string | null;
  phoneNumber?: string | null;
  role?: string;
}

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

// Middleware kiểm tra quyền theo roleId (1: Admin, 2: Teacher, 3: Student, 4: Parent)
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
