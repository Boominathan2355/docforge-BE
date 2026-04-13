import { Types } from 'mongoose';
import { Attachment } from '../models/Attachment';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';
import { assertPageAccess } from './permission.service';

/**
 * Mock AWS S3 Upload Function
 * In a real application, you would configure the AWS SDK and upload the buffer to an S3 bucket
 */
const uploadToMockS3 = async (fileName: string, fileBuffer: Buffer, mimeType: string): Promise<string> => {
  // Simulate network latency
  await new Promise((resolve) => setTimeout(resolve, 500));
  const uniqueId = new Types.ObjectId().toString();
  const safeFilename = encodeURIComponent(fileName.replace(/\s+/g, '-'));
  return `https://mock-s3-bucket.s3.amazonaws.com/attachments/${uniqueId}-${safeFilename}`;
};

/**
 * Mock AWS S3 Delete Function
 */
const deleteFromMockS3 = async (fileUrl: string): Promise<void> => {
  // Simulate network latency
  await new Promise((resolve) => setTimeout(resolve, 200));
  console.log(`Deleted ${fileUrl} from Mock S3`);
};

export const uploadAttachment = async (
  pageId: string,
  file: Express.Multer.File,
  user: AuthUser
) => {
  // 1. Verify user has editor permissions on the page
  const { page } = await assertPageAccess(pageId, user, 'Editor');

  // 2. Upload file to S3
  const fileUrl = await uploadToMockS3(file.originalname, file.buffer, file.mimetype);

  // 3. Store attachment metadata in the database
  const attachment = await Attachment.create({
    pageId: page._id,
    fileName: file.originalname,
    fileUrl,
    fileSize: file.size,
    uploadedBy: new Types.ObjectId(user.id),
  });

  return attachment;
};

export const getAttachments = async (pageId: string, user: AuthUser) => {
  // 1. Verify user has viewer permissions on the page
  const { page } = await assertPageAccess(pageId, user, 'Viewer');

  // 2. Fetch attachments associated with this page
  const attachments = await Attachment.find({ pageId: page._id })
    .sort({ createdAt: -1 })
    .populate('uploadedBy', 'name email');

  return attachments;
};

export const deleteAttachment = async (attachmentId: string, user: AuthUser) => {
  const attachment = await Attachment.findById(attachmentId);

  if (!attachment) {
    throw new AppError('Attachment not found', 404, 'ATTACHMENT_NOT_FOUND');
  }

  // 1. Verify user has editor permissions on the parent page
  await assertPageAccess(attachment.pageId.toString(), user, 'Editor');

  // 2. Delete file from S3
  await deleteFromMockS3(attachment.fileUrl);

  // 3. Remove metadata from database
  await attachment.deleteOne();

  return { message: 'Attachment deleted successfully' };
};