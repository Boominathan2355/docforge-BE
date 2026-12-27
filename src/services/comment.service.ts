import { Types } from 'mongoose';
import { hasRoleAtLeast } from '../constants/roles';
import { Comment, User } from '../models';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';
import { extractMentionEmails, extractMentionUsernames } from '../utils/string';
import { assertPageAccess, assertSpaceAccess } from './permission.service';

interface CreateCommentInput {
  body: string;
  parentCommentId?: string;
}

interface UpdateCommentInput {
  body: string;
}

interface CommentTreeNode {
  _id: string;
  body: string;
  parentComment: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: unknown;
  mentions: unknown[];
  isDeleted: boolean;
  replies: CommentTreeNode[];
}

const toObjectId = (value: string): Types.ObjectId => {
  return new Types.ObjectId(value);
};

const resolveMentionUserIds = async (body: string): Promise<Types.ObjectId[]> => {
  const mentionEmails = extractMentionEmails(body);
  const mentionUsernames = extractMentionUsernames(body);
  if (mentionEmails.length === 0 && mentionUsernames.length === 0) {
    return [];
  }

  const orConditions: Record<string, unknown>[] = [];
  if (mentionEmails.length > 0) {
    orConditions.push({ email: { $in: mentionEmails } });
  }
  if (mentionUsernames.length > 0) {
    orConditions.push({ username: { $in: mentionUsernames } });
  }

  const users = await User.find({ $or: orConditions }).select('_id');
  return users.map((user) => user._id as Types.ObjectId);
};

const buildCommentTree = (comments: Awaited<ReturnType<typeof Comment.find>>): CommentTreeNode[] => {
  const nodeById = new Map<string, CommentTreeNode>();
  const roots: CommentTreeNode[] = [];

  for (const comment of comments) {
    const id = comment._id.toString();
    nodeById.set(id, {
      _id: id,
      body: comment.body,
      parentComment: comment.parentComment ? comment.parentComment.toString() : null,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      createdBy: comment.createdBy,
      mentions: comment.mentions,
      isDeleted: comment.isDeleted,
      replies: [],
    });
  }

  for (const node of nodeById.values()) {
    if (!node.parentComment) {
      roots.push(node);
      continue;
    }

    const parentNode = nodeById.get(node.parentComment);
    if (parentNode) {
      parentNode.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
};

export const listComments = async (pageId: string, user: AuthUser) => {
  const { page } = await assertPageAccess(pageId, user, 'Viewer');

  const comments = await Comment.find({
    page: page._id,
  })
    .sort({ createdAt: 1 })
    .populate('createdBy', 'name email role')
    .populate('mentions', 'name email role');

  return buildCommentTree(comments);
};

export const createComment = async (
  pageId: string,
  input: CreateCommentInput,
  user: AuthUser,
) => {
  const { page } = await assertPageAccess(pageId, user, 'Viewer');

  if (input.parentCommentId) {
    const parentComment = await Comment.findById(input.parentCommentId);
    if (!parentComment || String(parentComment.page) !== page._id.toString()) {
      throw new AppError('Parent comment not found for this page', 404, 'COMMENT_PARENT_NOT_FOUND');
    }
  }

  const mentionIds = await resolveMentionUserIds(input.body);

  const comment = await Comment.create({
    page: page._id,
    space: page.space,
    parentComment: input.parentCommentId ?? null,
    body: input.body.trim(),
    mentions: mentionIds,
    createdBy: user.id,
    updatedBy: user.id,
  });

  return Comment.findById(comment._id)
    .populate('createdBy', 'name email role')
    .populate('mentions', 'name email role');
};

export const updateComment = async (
  commentId: string,
  input: UpdateCommentInput,
  user: AuthUser,
) => {
  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
  }

  const { role } = await assertSpaceAccess(String(comment.space), user, 'Viewer');
  const isOwner = String(comment.createdBy) === user.id;
  if (!isOwner && !hasRoleAtLeast(role, 'Editor')) {
    throw new AppError('You are not allowed to edit this comment', 403, 'COMMENT_EDIT_FORBIDDEN');
  }

  comment.body = input.body.trim();
  comment.updatedBy = toObjectId(user.id);
  comment.mentions = await resolveMentionUserIds(input.body);

  await comment.save();

  return Comment.findById(comment._id)
    .populate('createdBy', 'name email role')
    .populate('mentions', 'name email role');
};

export const deleteComment = async (commentId: string, user: AuthUser): Promise<void> => {
  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
  }

  const { role } = await assertSpaceAccess(String(comment.space), user, 'Viewer');
  const isOwner = String(comment.createdBy) === user.id;
  if (!isOwner && !hasRoleAtLeast(role, 'Editor')) {
    throw new AppError('You are not allowed to delete this comment', 403, 'COMMENT_DELETE_FORBIDDEN');
  }

  comment.isDeleted = true;
  comment.body = '[deleted comment]';
  comment.updatedBy = toObjectId(user.id);
  comment.mentions = [];

  await comment.save();
};
