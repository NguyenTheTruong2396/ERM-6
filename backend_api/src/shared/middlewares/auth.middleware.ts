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
- Middleware xác thực JWT.
- Header: Authorization: Bearer <token>
- Thành công → gán req.user và gọi next().
- Thất bại → trả 401.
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

/**
- Middleware phân quyền theo roleId 
- Đặt sau authMiddleware.
 */
export function authorizeRoles(...allowedRoleIds: number[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthenticated user.' });
      return;
    }

    if (!allowedRoleIds.includes(req.user.roleId)) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to access this resource.',
      });
      return;
    }

    next();
  };

};
}
