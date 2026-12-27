import { z } from 'zod';
import { normalizeResourceRole, RESOURCE_ROLES, type LegacyRoleInput } from '../constants/roles';
import { objectIdSchema } from './common.validator';

const roleSchema = z.preprocess(
  (value) => (typeof value === 'string' ? normalizeResourceRole(value as LegacyRoleInput) : value),
  z.enum(RESOURCE_ROLES),
);

export const spaceIdParamsSchema = z.object({
  spaceId: objectIdSchema,
});

export const createSpaceBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_\-]{2,20}$/)
    .optional(),
  description: z.string().max(1000).optional(),
  productId: objectIdSchema.optional().nullable(),
  isCompanyDoc: z.boolean().optional(),
});

export const updateSpaceBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().max(1000).optional(),
    productId: objectIdSchema.optional().nullable(),
    isCompanyDoc: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.description !== undefined ||
      value.productId !== undefined ||
      value.isCompanyDoc !== undefined,
    {
      message: 'At least one field must be provided',
    },
  );

export const addMemberBodySchema = z.object({
  userId: objectIdSchema,
  role: roleSchema,
});

export const updateMemberBodySchema = z.object({
  role: roleSchema,
});

export const memberParamsSchema = z.object({
  spaceId: objectIdSchema,
  memberId: objectIdSchema,
});
