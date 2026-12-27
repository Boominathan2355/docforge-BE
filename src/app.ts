import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env';
import { requireAuth } from './middlewares/auth.middleware';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import { apiRateLimiter, authRateLimiter } from './middlewares/rateLimit.middleware';
import authRoutes from './routes/auth.routes';
import adminRoutes from './routes/admin.routes';
import commentRoutes from './routes/comment.routes';
import pageRoutes from './routes/page.routes';
import productRoutes from './routes/product.routes';
import projectRoutes from './routes/project.routes';
import spaceRoutes from './routes/space.routes';
import attachmentRoutes from './routes/attachment.routes';

const getCorsOrigin = (): true | string[] => {
  if (env.CORS_ORIGIN === '*') {
    return true;
  }

  return env.CORS_ORIGIN.split(',').map((origin) => origin.trim());
};

export const createApp = () => {
  const app = express();
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: getCorsOrigin(),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(mongoSanitize());

  app.get('/', (_req, res) => {
    res.status(200).json({ message: 'DocForge API Server is running. Please access the frontend application.' });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api', apiRateLimiter);
  app.use('/api/auth', authRateLimiter, authRoutes);
  app.use('/api/admin', requireAuth, adminRoutes);
  app.use('/admin', apiRateLimiter, requireAuth, adminRoutes);
  app.use('/api/projects', requireAuth, projectRoutes);
  app.use('/api/products', requireAuth, productRoutes);
  app.use('/api/spaces', requireAuth, spaceRoutes);
  app.use('/api', requireAuth, pageRoutes);
  app.use('/api', requireAuth, commentRoutes);
  app.use('/api', requireAuth, attachmentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
