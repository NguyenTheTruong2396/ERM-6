import { NextFunction, Request, Response } from 'express';

export interface RealtimeEventPayload {
  type: 'invalidate';
  domains: string[];
  method?: string;
  path?: string;
  actorUserId?: number;
  actorRoleId?: number;
  ts: number;
}

interface RealtimeClient {
  id: number;
  userId: number;
  roleId: number;
  res: Response;
  heartbeatTimer: NodeJS.Timeout;
}

class RealtimeHub {
  private clients = new Set<RealtimeClient>();
  private nextClientId = 1;

  addClient(userId: number, roleId: number, req: Request, res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const id = this.nextClientId++;
    const heartbeatTimer = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        this.removeClient(client);
      }
    }, 25000);

    const client: RealtimeClient = { id, userId, roleId, res, heartbeatTimer };
    this.clients.add(client);

    try {
      res.write(
        `event: connected\ndata: ${JSON.stringify({ ok: true, clientId: id, userId, roleId, ts: Date.now() })}\n\n`,
      );
    } catch {
      this.removeClient(client);
      return;
    }

    req.on('close', () => {
      this.removeClient(client);
    });
  }

  private removeClient(client: RealtimeClient): void {
    clearInterval(client.heartbeatTimer);
    this.clients.delete(client);
  }

  publishDomains(
    domains: string[],
    meta?: { method?: string; path?: string; actorUserId?: number; actorRoleId?: number },
  ): void {
    if (domains.length === 0 || this.clients.size === 0) return;

    const payload: RealtimeEventPayload = {
      type: 'invalidate',
      domains: Array.from(new Set(domains)),
      ...(meta?.method ? { method: meta.method } : {}),
      ...(meta?.path ? { path: meta.path } : {}),
      ...(meta?.actorUserId ? { actorUserId: meta.actorUserId } : {}),
      ...(meta?.actorRoleId ? { actorRoleId: meta.actorRoleId } : {}),
      ts: Date.now(),
    };

    const frame = `event: invalidate\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of Array.from(this.clients)) {
      try {
        client.res.write(frame);
      } catch {
        this.removeClient(client);
      }
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }
}

export const realtimeHub = new RealtimeHub();

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function inferDomainsFromRequest(method: string, originalUrl: string): string[] {
  const url = originalUrl.toLowerCase().split('?')[0];

  if (url.startsWith('/api/classes')) {
    return ['classes', 'users', 'analytics', 'roadmap', 'lessons'];
  }
  if (url.startsWith('/api/users')) {
    return ['users', 'classes', 'family', 'analytics', 'profile'];
  }
  if (url.startsWith('/api/family')) {
    return ['family', 'users', 'analytics', 'roadmap', 'lessons', 'tests'];
  }
  if (url.startsWith('/api/questions')) {
    return ['questions', 'tests'];
  }
  if (url.startsWith('/api/lesson_program') || url.startsWith('/api/lesson-program')) {
    if (url.includes('/writing-check') || url.includes('/hint')) return [];
    return ['lessons', 'analytics', 'roadmap'];
  }
  if (url.startsWith('/api/tests') || url.startsWith('/api/submissions')) {
    return ['tests', 'analytics', 'roadmap', 'lessons'];
  }
  if (url.startsWith('/api/roadmap')) {
    return ['roadmap', 'analytics'];
  }
  if (url.startsWith('/api/system')) {
    return ['system'];
  }
  if (url.startsWith('/api/ai') || url.startsWith('/api/speech_ai')) {
    return ['roadmap', 'analytics'];
  }
  if (url.startsWith('/api/auth')) {
    if (
      url.endsWith('/login') ||
      url.endsWith('/google-login') ||
      url.endsWith('/refresh-token') ||
      url.endsWith('/logout') ||
      url.endsWith('/forgot-password') ||
      url.endsWith('/verify-otp')
    ) {
      return [];
    }
    return ['profile', 'users', 'family'];
  }

  return method === 'DELETE' ? ['all'] : [];
}

/**
 * Tự động phát sự kiện realtime mỗi khi một request ghi dữ liệu (POST/PUT/PATCH/DELETE)
 * kết thúc thành công (HTTP 2xx).
 */
export function realtimeMutationMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!MUTATION_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  res.once('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;
    const domains = inferDomainsFromRequest(req.method, req.originalUrl || req.url);
    if (domains.length === 0) return;
    realtimeHub.publishDomains(domains, {
      method: req.method,
      path: (req.originalUrl || req.url).split('?')[0],
      actorUserId: req.user?.userId,
      actorRoleId: req.user?.roleId,
    });
  });

  next();
}
