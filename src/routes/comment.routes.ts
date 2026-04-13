import { Router } from 'express';
import {
  createCommentController,
  deleteCommentController,
  listCommentsController,
  updateCommentController,
} from '../controllers/comment.controller';
import { validate } from '../middlewares/validate.middleware';
import {
  commentIdParamsSchema,
  createCommentBodySchema,
  pageCommentsParamsSchema,
  updateCommentBodySchema,
} from '../validators/comment.validator';

const commentRoutes = Router();

commentRoutes.get('/pages/:pageId/comments', validate({ params: pageCommentsParamsSchema }), listCommentsController);
commentRoutes.post(
  '/pages/:pageId/comments',
  validate({ params: pageCommentsParamsSchema, body: createCommentBodySchema }),
  createCommentController,
);
commentRoutes.patch(
  '/comments/:commentId',
  validate({ params: commentIdParamsSchema, body: updateCommentBodySchema }),
  updateCommentController,
);
commentRoutes.delete('/comments/:commentId', validate({ params: commentIdParamsSchema }), deleteCommentController);

export default commentRoutes;
