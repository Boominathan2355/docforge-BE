import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { can } from '../services/permission.service';
import type { AuthUser } from '../types/auth';
import { verifyAccessToken } from '../utils/jwt';

interface PagePayload {
  pageId: string;
}

interface TypingPayload extends PagePayload {
  userId: string;
  userName: string;
}

const getCorsOrigin = (): true | string[] => {
  if (env.CORS_ORIGIN === '*') {
    return true;
  }

  return env.CORS_ORIGIN.split(',').map((origin) => origin.trim());
};

const extractSocketToken = (
  authToken: unknown,
  authorizationHeader?: string,
): string | null => {
  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }

  if (authorizationHeader) {
    const [scheme, token] = authorizationHeader.split(' ');
    if (scheme === 'Bearer' && token) {
      return token;
    }
  }

  return null;
};

export const registerCollaborationSocket = (httpServer: HttpServer): Server => {
  const io = new Server(httpServer, {
    cors: {
      origin: getCorsOrigin(),
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = extractSocketToken(
      socket.handshake.auth?.token,
      socket.handshake.headers.authorization,
    );

    if (!token) {
      return next(new Error('AUTH_REQUIRED'));
    }

    try {
      const payload = verifyAccessToken(token);
      const user: AuthUser = {
        id: payload.sub,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        groupIds: payload.groupIds ?? [],
      };
      socket.data.user = user;
      next();
    } catch {
      next(new Error('AUTH_INVALID_TOKEN'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as AuthUser;

    socket.on('join-page', async ({ pageId }: PagePayload) => {
      try {
        const allowed = await can(user, 'view', { type: 'page', id: pageId });
        if (!allowed) {
          socket.emit('permission:denied', { pageId, action: 'view' });
          return;
        }

        socket.join(`page:${pageId}`);
        socket.to(`page:${pageId}`).emit('presence:joined', {
          socketId: socket.id,
          userId: user.id,
        });
      } catch {
        socket.emit('permission:denied', { pageId, action: 'view' });
      }
    });

    socket.on('leave-page', ({ pageId }: PagePayload) => {
      socket.leave(`page:${pageId}`);
      socket.to(`page:${pageId}`).emit('presence:left', {
        socketId: socket.id,
        userId: user.id,
      });
    });

    socket.on('typing:start', async ({ pageId, userId, userName }: TypingPayload) => {
      try {
        const allowed = await can(user, 'edit', { type: 'page', id: pageId });
        if (!allowed) {
          socket.emit('permission:denied', { pageId, action: 'edit' });
          return;
        }
        socket.to(`page:${pageId}`).emit('typing:start', { userId, userName });
      } catch {
        socket.emit('permission:denied', { pageId, action: 'edit' });
      }
    });

    socket.on('typing:stop', async ({ pageId, userId }: Pick<TypingPayload, 'pageId' | 'userId'>) => {
      try {
        const allowed = await can(user, 'edit', { type: 'page', id: pageId });
        if (!allowed) {
          return;
        }
        socket.to(`page:${pageId}`).emit('typing:stop', { userId });
      } catch {
        // ignore denied stop
      }
    });

    socket.on(
      'page:content-updated',
      async ({ pageId, content }: { pageId: string; content: string }) => {
        try {
          const allowed = await can(user, 'edit', { type: 'page', id: pageId });
          if (!allowed) {
            socket.emit('permission:denied', { pageId, action: 'edit' });
            return;
          }
          socket.to(`page:${pageId}`).emit('page:content-updated', { content });
        } catch {
          socket.emit('permission:denied', { pageId, action: 'edit' });
        }
      },
    );
  });

  return io;
};
