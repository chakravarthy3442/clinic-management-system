import crypto from 'crypto';
import type { IncomingMessage } from 'http';
import type { Server } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { prisma } from './prisma.js';

interface AuthedSocket extends WebSocket {
  userId?: string;
  roleName?: string;
  isAlive?: boolean;
}

let wss: WebSocketServer | null = null;

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  }
  return out;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function initWebSocketServer(server: Server): void {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws: AuthedSocket, req: IncomingMessage) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const rawToken = cookies['spc_session'];
      if (!rawToken) {
        ws.close(4001, 'Unauthorized');
        return;
      }
      const tokenHash = hashSessionToken(rawToken);
      const session = await prisma.session.findUnique({
        where: { tokenHash },
        include: { user: { include: { role: true } } },
      });

      if (
        !session ||
        session.revokedAt ||
        session.expiresAt < new Date() ||
        !session.user.isActive
      ) {
        ws.close(4001, 'Unauthorized');
        return;
      }

      ws.userId = session.userId;
      ws.roleName = session.user.role.name;
      ws.isAlive = true;

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.send(JSON.stringify({ type: 'connected', role: ws.roleName }));
    } catch {
      ws.close(4001, 'Unauthorized');
    }
  });

  const interval = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      const sock = client as AuthedSocket;
      if (sock.isAlive === false) {
        sock.terminate();
        continue;
      }
      sock.isAlive = false;
      sock.ping();
    }
  }, 30000);

  wss.on('close', () => clearInterval(interval));
}

export function broadcastEvent(
  eventType: string,
  payload: Record<string, unknown> = {},
  targetRoles?: string[],
  targetUserId?: string
): void {
  if (!wss) return;
  const message = JSON.stringify({
    type: eventType,
    payload,
    timestamp: new Date().toISOString(),
  });

  for (const client of wss.clients) {
    const sock = client as AuthedSocket;
    if (sock.readyState !== WebSocket.OPEN) continue;
    if (targetUserId && sock.userId !== targetUserId) continue;
    if (targetRoles && targetRoles.length > 0 && (!sock.roleName || !targetRoles.includes(sock.roleName))) {
      continue;
    }
    sock.send(message);
  }
}
