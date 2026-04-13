import { z } from 'zod';
import { objectIdSchema } from './common.validator';

export const pageIdParamsSchema = z.object({
  pageId: objectIdSchema,
});

export const spacePagesParamsSchema = z.object({
  spaceId: objectIdSchema,
});

export const createPageBodySchema = z.object({
  title: z.string().trim().min(1).max(240),
  content: z.string().max(200000).optional(),
  parentPageId: objectIdSchema.optional(),
});

export const updatePageBodySchema = z
  .object({
    title: z.string().trim().min(1).max(240).optional(),
    content: z.string().max(200000).optional(),
    parentPageId: objectIdSchema.nullable().optional(),
    changeSummary: z.string().max(280).optional(),
  })
  .refine((value) => {
    return (
      value.title !== undefined ||
      value.content !== undefined ||
      value.parentPageId !== undefined ||
      value.changeSummary !== undefined
    );
  }, {
    message: 'At least one field must be provided',
  });

export const restoreVersionParamsSchema = z.object({
  pageId: objectIdSchema,
  versionNumber: z.coerce.number().int().positive(),
});

export const pageSearchQuerySchema = z.object({
  q: z.string().trim().min(1),
  limit: z.coerce.number().int().positive().max(100).optional(),
});
