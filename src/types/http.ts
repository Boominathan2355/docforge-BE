import type { Request } from 'express';
import type { AuthUser } from './auth';

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
}
