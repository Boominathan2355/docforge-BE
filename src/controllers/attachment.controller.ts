import { type RequestHandler } from 'express';
import { deleteAttachment, getAttachments, uploadAttachment } from '../services/attachment.service';
import type { AuthenticatedRequest } from '../types/http';
import { AppError } from '../utils/appError';
import { asyncHandler } from '../utils/asyncHandler';

export const uploadAttachmentController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const { pageId } = req.params;
  const file = req.file;

  if (!file) {
    throw new AppError('No file uploaded', 400, 'FILE_MISSING');
  }

  const attachment = await uploadAttachment(pageId, file, authRequest.user);
  res.status(201).json({ attachment });
});

export const getAttachmentsController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const attachments = await getAttachments(req.params.pageId, authRequest.user);
  res.status(200).json({ attachments });
});

export const deleteAttachmentController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  await deleteAttachment(req.params.attachmentId, authRequest.user);
  res.status(204).send();
});