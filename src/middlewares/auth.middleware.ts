import type { RequestHandler } from 'express';
import { hasRoleAtLeast, type GlobalRole } from '../constants/roles';
import type { AuthenticatedRequest } from '../types/http';
import { AppError } from '../utils/appError';
import { verifyAccessToken } from '../utils/jwt';

const extractBearerToken = (authorizationHeader?: string): string | null => {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }

  return token;
};

import { User } from '../models/User';

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = extractBearerToken(req.header('Authorization'));
  if (!token) {
    return next(new AppError('Authentication token is missing', 401, 'AUTH_REQUIRED'));
  }

  try {
    const payload = verifyAccessToken(token);
    const dbUser = await User.findById(payload.sub).select('name email role groupIds isActive');
    if (!dbUser) {
      return next(new AppError('User account no longer exists', 401, 'AUTH_USER_NOT_FOUND'));
    }
    if (dbUser.isActive === false) {
      return next(new AppError('User account is deactivated', 403, 'AUTH_USER_DEACTIVATED'));
    }

    const authRequest = req as AuthenticatedRequest;
    authRequest.user = {
      id: payload.sub,
      name: dbUser.name || payload.name,
      email: dbUser.email ?? payload.email,
      role: dbUser.role || payload.role,
      groupIds: dbUser.groupIds ?? payload.groupIds ?? [],
    };

    next();
  } catch (error) {
    next(new AppError('Authentication token is invalid or expired', 401, 'AUTH_INVALID_TOKEN', error));
  }
};

export const requireGlobalRole = (minimumRole: GlobalRole): RequestHandler => {
  return (req, _res, next) => {
    const authRequest = req as AuthenticatedRequest;
    if (!authRequest.user) {
      return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    }

    if (!hasRoleAtLeast(authRequest.user.role, minimumRole)) {
      return next(new AppError('Insufficient global role permissions', 403, 'ROLE_FORBIDDEN'));
    }

    next();
  };
};
