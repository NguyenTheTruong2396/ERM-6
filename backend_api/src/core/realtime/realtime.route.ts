import { Router, Request, Response } from 'express';
import { verifyJwtToken } from '../../shared/middlewares/auth.middleware';
import { realtimeHub } from './realtime.hub';

const router = Router();

router.get('/stream', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const headerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : null;
  const token = headerToken || queryToken;

  if (!token) {
    res.status(401).json({ success: false, message: 'Missing authentication token.' });
    return;
  }

  const decoded = verifyJwtToken(token);
  if (!decoded) {
    res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    return;
  }

  realtimeHub.addClient(Number(decoded.userId), Number(decoded.roleId), req, res);
});

export default router;
