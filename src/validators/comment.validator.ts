import { z } from 'zod';
import { objectIdSchema } from './common.validator';

export const pageCommentsParamsSchema = z.object({
  pageId: objectIdSchema,
});

export const commentIdParamsSchema = z.object({
  commentId: objectIdSchema,
});

export const createCommentBodySchema = z.object({
  body: z.string().trim().min(1).max(4000),
  parentCommentId: objectIdSchema.optional(),
});

export const updateCommentBodySchema = z.object({
  body: z.string().trim().min(1).max(4000),
});
