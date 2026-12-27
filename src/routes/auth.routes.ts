import { Router } from 'express';
import {
  bootstrapSuperAdminController,
  loginController,
  logoutController,
  meController,
  refreshController,
  signupController,
} from '../controllers/auth.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  loginBodySchema,
  logoutBodySchema,
  refreshBodySchema,
  signupBodySchema,
} from '../validators/auth.validator';

const authRoutes = Router();

authRoutes.post('/signup', validate({ body: signupBodySchema }), signupController);
authRoutes.post('/bootstrap-super-admin', validate({ body: signupBodySchema }), bootstrapSuperAdminController);
authRoutes.post('/login', validate({ body: loginBodySchema }), loginController);
authRoutes.post('/refresh', validate({ body: refreshBodySchema }), refreshController);
authRoutes.post('/logout', validate({ body: logoutBodySchema }), logoutController);
authRoutes.get('/me', requireAuth, meController);

export default authRoutes;
