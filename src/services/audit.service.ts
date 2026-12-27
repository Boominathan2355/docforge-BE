import { AuditLog } from '../models';

export interface AuditLogInput {
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}

export const recordAuditLog = async (input: AuditLogInput): Promise<void> => {
  await AuditLog.create({
    actorId: input.actorId,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: String(input.resourceId),
    before: input.before ?? null,
    after: input.after ?? null,
    ip: input.ip ?? '',
    timestamp: new Date(),
  });
};
