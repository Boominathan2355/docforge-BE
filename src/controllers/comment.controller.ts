import type { RequestHandler } from 'express';
import {
  createComment,
  deleteComment,
  listComments,
  updateComment,
} from '../services/comment.service';
import type { AuthenticatedRequest } from '../types/http';
import { asyncHandler } from '../utils/asyncHandler';

export const listCommentsController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const comments = await listComments(req.params.pageId, authRequest.user);
  res.status(200).json({ comments });
});

export const createCommentController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const comment = await createComment(req.params.pageId, req.body, authRequest.user);
  res.status(201).json({ comment });
});

export const updateCommentController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const comment = await updateComment(req.params.commentId, req.body, authRequest.user);
  res.status(200).json({ comment });
});

export const deleteCommentController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  await deleteComment(req.params.commentId, authRequest.user);
  res.status(204).send();
});
