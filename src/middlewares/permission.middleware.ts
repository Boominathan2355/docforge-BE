import type { RequestHandler } from 'express';
import type { ResourceType } from '../models/PermissionGrant';
import { assertCan, type PermissionAction } from '../services/permission.service';
import type { AuthenticatedRequest } from '../types/http';
import { AppError } from '../utils/appError';

export const requirePermission = (
  action: PermissionAction,
  resourceType: ResourceType,
  paramName: string,
): RequestHandler => {
  return async (req, _res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      if (!authReq.user) {
        return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
      }

      const resourceId = req.params[paramName];
      if (!resourceId) {
        return next(new AppError(`Missing route parameter: ${paramName}`, 400, 'BAD_REQUEST'));
      }

      await assertCan(authReq.user, action, {
        type: resourceType,
        id: resourceId,
      });

      next();
    } catch (error) {
      next(error);
    }
  };
};
