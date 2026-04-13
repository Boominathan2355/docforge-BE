import { Router } from 'express';
import multer from 'multer';
import {
  deleteAttachmentController,
  getAttachmentsController,
  uploadAttachmentController,
} from '../controllers/attachment.controller';
import { requireAuth } from '../middlewares/auth.middleware';

const attachmentRoutes = Router();

// Configure Multer for in-memory uploads (before pushing to S3)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // Limit to 10MB
  },
});

attachmentRoutes.use(requireAuth);

// Uploads a file to a specific page
attachmentRoutes.post(
  '/pages/:pageId/attachments',
  upload.single('file'),
  uploadAttachmentController
);

// Get all attachments for a specific page
attachmentRoutes.get('/pages/:pageId/attachments', getAttachmentsController);

// Delete an attachment
attachmentRoutes.delete('/attachments/:attachmentId', deleteAttachmentController);

export default attachmentRoutes;