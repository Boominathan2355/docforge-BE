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

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = extractBearerToken(req.header('Authorization'));
  if (!token) {
    return next(new AppError('Authentication token is missing', 401, 'AUTH_REQUIRED'));
  }

  try {
    const payload = verifyAccessToken(token);
    const authRequest = req as AuthenticatedRequest;
    authRequest.user = {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      groupIds: payload.groupIds ?? [],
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
