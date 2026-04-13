import { z } from 'zod';
import { SPACE_ROLES } from '../constants/roles';
import { objectIdSchema } from './common.validator';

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
});

export const updateSpaceBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().max(1000).optional(),
  })
  .refine((value) => value.name !== undefined || value.description !== undefined, {
    message: 'At least one field must be provided',
  });

export const addMemberBodySchema = z.object({
  userId: objectIdSchema,
  role: z.enum(SPACE_ROLES),
});

export const updateMemberBodySchema = z.object({
  role: z.enum(SPACE_ROLES),
});

export const memberParamsSchema = z.object({
  spaceId: objectIdSchema,
  memberId: objectIdSchema,
});
