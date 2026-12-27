import { z } from 'zod';
import {
  GLOBAL_ROLES,
  normalizeResourceRole,
  RESOURCE_ROLES,
  type LegacyRoleInput,
} from '../constants/roles';
import { GRANT_EFFECTS, RESOURCE_TYPES, SUBJECT_TYPES } from '../models/PermissionGrant';
import { objectIdSchema } from './common.validator';

const resourceRoleSchema = z.preprocess(
  (value) => (typeof value === 'string' ? normalizeResourceRole(value as LegacyRoleInput) : value),
  z.enum(RESOURCE_ROLES),
);

export const projectIdParamsSchema = z.object({
  projectId: objectIdSchema,
});

export const productIdParamsSchema = z.object({
  productId: objectIdSchema,
});

export const grantIdParamsSchema = z.object({
  grantId: objectIdSchema,
});

export const userIdParamsSchema = z.object({
  userId: objectIdSchema,
});

export const createProjectBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(1000).optional(),
  memberIds: z.array(objectIdSchema).optional(),
});

export const updateProjectBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().max(1000).optional(),
    memberIds: z.array(objectIdSchema).optional(),
  })
  .refine(
    (v) => v.name !== undefined || v.description !== undefined || v.memberIds !== undefined,
    { message: 'At least one field must be provided' },
  );

export const createProductBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(1000).optional(),
  projectId: objectIdSchema,
});

export const updateProductBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().max(1000).optional(),
  })
  .refine((v) => v.name !== undefined || v.description !== undefined, {
    message: 'At least one field must be provided',
  });

export const listGrantsQuerySchema = z.object({
  resourceType: z.enum(RESOURCE_TYPES),
  resourceId: objectIdSchema,
});

export const upsertGrantBodySchema = z.object({
  subjectType: z.enum(SUBJECT_TYPES),
  subjectId: z.string().trim().min(1),
  resourceType: z.enum(RESOURCE_TYPES),
  resourceId: objectIdSchema,
  role: resourceRoleSchema,
  effect: z.enum(GRANT_EFFECTS).default('allow'),
});

export const adminCreateUserBodySchema = z.object({
  username: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .refine((val) => !/\s/.test(val), 'Username cannot contain spaces'),
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(255).optional(),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((val) => !/\s/.test(val), 'Password cannot contain spaces'),
  role: z.enum(GLOBAL_ROLES).default('MEMBER'),
  groupIds: z.array(z.string().trim().min(1)).optional(),
});

export const adminUpdateUserBodySchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .refine((val) => !/\s/.test(val), 'Username cannot contain spaces')
      .optional(),
    name: z.string().trim().min(2).max(120).optional(),
    password: z
      .string()
      .min(8)
      .max(72)
      .refine((val) => !/\s/.test(val), 'Password cannot contain spaces')
      .optional(),
    role: z.enum(GLOBAL_ROLES).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.username !== undefined ||
      v.name !== undefined ||
      v.password !== undefined ||
      v.role !== undefined ||
      v.isActive !== undefined,
    { message: 'At least one field must be provided' },
  );

export const updateUserRoleBodySchema = z.object({
  role: z.enum(GLOBAL_ROLES),
});
