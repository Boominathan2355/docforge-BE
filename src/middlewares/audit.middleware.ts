import type { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../services/audit.service';
import type { AuthenticatedRequest } from '../types/http';

export interface AuditMiddlewareOptions {
  action: string;
  resourceType: string;
  getResourceId?: (req: Request, res: Response) => string | undefined;
}

/**
 * Express middleware that emits an AuditLog entry after a successful mutating response.
 * Controllers can attach `res.locals.audit = { resourceId, before, after }` for rich diffs.
 */
export const auditAction = (options: AuditMiddlewareOptions) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.on('finish', () => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        return;
      }

      const authReq = req as AuthenticatedRequest;
      const auditLocals = (res.locals.audit ?? {}) as {
        actorId?: string;
        resourceId?: string;
        before?: unknown;
        after?: unknown;
      };

      const actorId = auditLocals.actorId ?? authReq.user?.id;
      const resourceId =
        auditLocals.resourceId ?? options.getResourceId?.(req, res) ?? 'unknown';

      if (!actorId) {
        return;
      }

      void recordAuditLog({
        actorId,
        action: options.action,
        resourceType: options.resourceType,
        resourceId,
        before: auditLocals.before ?? null,
        after: auditLocals.after ?? null,
        ip: req.ip ?? '',
      }).catch((err) => {
        console.error('Failed to record audit log:', err);
      });
    });

    next();
  };
};
