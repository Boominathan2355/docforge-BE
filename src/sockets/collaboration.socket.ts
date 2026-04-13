import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env';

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

export const registerCollaborationSocket = (httpServer: HttpServer): Server => {
  const io = new Server(httpServer, {
    cors: {
      origin: getCorsOrigin(),
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('join-page', ({ pageId }: PagePayload) => {
      socket.join(`page:${pageId}`);
      socket.to(`page:${pageId}`).emit('presence:joined', { socketId: socket.id });
    });

    socket.on('leave-page', ({ pageId }: PagePayload) => {
      socket.leave(`page:${pageId}`);
      socket.to(`page:${pageId}`).emit('presence:left', { socketId: socket.id });
    });

    socket.on('typing:start', ({ pageId, userId, userName }: TypingPayload) => {
      socket.to(`page:${pageId}`).emit('typing:start', { userId, userName });
    });

    socket.on('typing:stop', ({ pageId, userId }: Pick<TypingPayload, 'pageId' | 'userId'>) => {
      socket.to(`page:${pageId}`).emit('typing:stop', { userId });
    });

    socket.on('page:content-updated', ({ pageId, content }: { pageId: string; content: string }) => {
      socket.to(`page:${pageId}`).emit('page:content-updated', { content });
    });
  });

  return io;
};
