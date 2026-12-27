import mongoose, { type HydratedDocument, Types } from 'mongoose';
import { Attachment, Comment, Page, PageVersion } from '../models';
import type { PageDocument } from '../models/Page';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';
import { escapeRegExp } from '../utils/string';
import { sanitizePageContent } from '../utils/sanitize';
import { recordAuditLog } from './audit.service';
import { assertPageAccess, assertSpaceAccess } from './permission.service';

interface CreatePageInput {
  title: string;
  content?: string;
  metadata?: Record<string, any>;
  parentPageId?: string;
}

interface UpdatePageInput {
  title?: string;
  content?: string;
  metadata?: Record<string, any>;
  parentPageId?: string | null;
  changeSummary?: string;
}

interface PageSearchInput {
  query: string;
  limit?: number;
}

interface PageTreeNode {
  _id: string;
  title: string;
  parentPage: string | null;
  depth: number;
  updatedAt: Date;
  children: PageTreeNode[];
}

type HydratedPage = HydratedDocument<PageDocument>;

const toObjectId = (value: string): Types.ObjectId => {
  return new Types.ObjectId(value);
};

const buildPath = (parentPath: string, parentId: string): string => {
  return `${parentPath}${parentId}/`;
};

const buildTree = (pages: Awaited<ReturnType<typeof Page.find>>): PageTreeNode[] => {
  const nodeById = new Map<string, PageTreeNode>();
  const roots: PageTreeNode[] = [];

  for (const page of pages) {
    const id = page._id.toString();
    nodeById.set(id, {
      _id: id,
      title: page.title,
      parentPage: page.parentPage ? page.parentPage.toString() : null,
      depth: page.depth,
      updatedAt: page.updatedAt,
      children: [],
    });
  }

  for (const node of nodeById.values()) {
    if (!node.parentPage) {
      roots.push(node);
      continue;
    }

    const parentNode = nodeById.get(node.parentPage);
    if (parentNode) {
      parentNode.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
};

const snapshotPageVersion = async (page: HydratedPage, changeSummary: string): Promise<void> => {
  await PageVersion.create({
    page: page._id,
    space: page.space,
    versionNumber: page.version,
    title: page.title,
    content: page.content,
    // @ts-ignore mapping metadata manually as Page.ts defines it loosely
    metadata: (page as any).metadata || {},
    changedBy: page.updatedBy,
    changeSummary,
  });
};

const updateDescendantPaths = async (
  spaceId: string,
  oldPrefix: string,
  newPrefix: string,
): Promise<void> => {
  const deltaDepth =
    newPrefix.split('/').filter(Boolean).length -
    oldPrefix.split('/').filter(Boolean).length;

  await Page.updateMany(
    {
      space: spaceId,
      path: { $regex: `^${escapeRegExp(oldPrefix)}` },
    },
    [
      {
        $set: {
          path: {
            $replaceOne: {
              input: '$path',
              find: oldPrefix,
              replacement: newPrefix,
            },
          },
          depth: {
            $add: ['$depth', deltaDepth],
          },
        },
      },
    ]
  );
};

const ensureValidParent = async (
  pageId: string,
  pageSpaceId: string,
  parentPageId: string,
  currentPagePrefix: string,
) => {
  if (pageId === parentPageId) {
    throw new AppError('Page cannot be its own parent', 400, 'PAGE_PARENT_SELF');
  }

  const parentPage = await Page.findById(parentPageId);
  if (!parentPage) {
    throw new AppError('Parent page not found', 404, 'PAGE_PARENT_NOT_FOUND');
  }

  if (String(parentPage.space) !== pageSpaceId) {
    throw new AppError('Parent page must belong to same space', 400, 'PAGE_PARENT_SPACE_MISMATCH');
  }

  const parentPrefix = buildPath(parentPage.path, parentPage._id.toString());
  if (parentPrefix.startsWith(currentPagePrefix)) {
    throw new AppError('Cannot move page under its own descendant', 400, 'PAGE_PARENT_CYCLE');
  }

  return parentPage;
};

export const listPageTree = async (
  spaceId: string,
  user: AuthUser,
  pageNumber: number = 1,
  limit: number = 50
) => {
  await assertSpaceAccess(spaceId, user, 'Viewer');

  const skip = (pageNumber - 1) * limit;

  const pages = await Page.find({ space: spaceId, parentPage: null })
    .sort({ title: 1, createdAt: 1 })
    .skip(skip)
    .limit(limit);

  const total = await Page.countDocuments({ space: spaceId, parentPage: null });

  const rootNodes: PageTreeNode[] = pages.map((page) => ({
    _id: page._id.toString(),
    title: page.title,
    parentPage: null,
    depth: page.depth,
    updatedAt: page.updatedAt,
    children: [], // Frontend dynamically fetches children
  }));

  return {
    nodes: rootNodes,
    pagination: {
      page: pageNumber,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getPageChildren = async (
  pageId: string,
  user: AuthUser,
  pageNumber: number = 1,
  limit: number = 50
) => {
  const { page: parent } = await assertPageAccess(pageId, user, 'Viewer');

  const skip = (pageNumber - 1) * limit;

  const children = await Page.find({ space: parent.space, parentPage: parent._id })
    .sort({ title: 1, createdAt: 1 })
    .skip(skip)
    .limit(limit);

  const total = await Page.countDocuments({ space: parent.space, parentPage: parent._id });

  const childNodes: PageTreeNode[] = children.map((page) => ({
    _id: page._id.toString(),
    title: page.title,
    parentPage: page.parentPage ? page.parentPage.toString() : null,
    depth: page.depth,
    updatedAt: page.updatedAt,
    children: [], // Frontend dynamically fetches children
  }));

  return {
    nodes: childNodes,
    pagination: {
      page: pageNumber,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const createPage = async (spaceId: string, input: CreatePageInput, user: AuthUser) => {
  await assertSpaceAccess(spaceId, user, 'Editor');

  let parentPageId: Types.ObjectId | null = null;
  let path = '/';
  let depth = 0;

  if (input.parentPageId) {
    const parentPage = await Page.findById(input.parentPageId);
    if (!parentPage || String(parentPage.space) !== spaceId) {
      throw new AppError('Parent page not found in this space', 404, 'PAGE_PARENT_NOT_FOUND');
    }

    parentPageId = parentPage._id;
    path = buildPath(parentPage.path, parentPageId.toString());
    depth = parentPage.depth + 1;
  }

  const page = await Page.create({
    title: input.title.trim(),
    content: sanitizePageContent(input.content ?? ''),
    metadata: input.metadata || {},
    space: spaceId,
    parentPage: parentPageId,
    path,
    depth,
    version: 1,
    createdBy: toObjectId(user.id),
    updatedBy: toObjectId(user.id),
  });

  return Page.findById(page._id)
    .populate('createdBy', 'name email role')
    .populate('updatedBy', 'name email role');
};

export const getPageById = async (pageId: string, user: AuthUser) => {
  const { page } = await assertPageAccess(pageId, user, 'Viewer');

  return Page.findById(page._id)
    .populate('createdBy', 'name email role')
    .populate('updatedBy', 'name email role');
};

export const updatePage = async (pageId: string, input: UpdatePageInput, user: AuthUser) => {
  const { page } = await assertPageAccess(pageId, user, 'Editor');

  const originalPath = page.path;
  const oldPrefix = buildPath(page.path, page._id.toString());
  let nextPath = page.path;
  let nextDepth = page.depth;
  let nextParentId = page.parentPage;

  if (input.parentPageId !== undefined) {
    if (input.parentPageId === null) {
      nextParentId = null;
      nextPath = '/';
      nextDepth = 0;
    } else {
      const parentPage = await ensureValidParent(
        page._id.toString(),
        String(page.space),
        input.parentPageId,
        oldPrefix,
      );

      nextParentId = parentPage._id;
      nextPath = buildPath(parentPage.path, nextParentId.toString());
      nextDepth = parentPage.depth + 1;
    }
  }

  await snapshotPageVersion(page, input.changeSummary?.trim() || 'Auto snapshot before update');

  if (input.title !== undefined) {
    page.title = input.title.trim();
  }

  if (input.content !== undefined) {
    page.content = sanitizePageContent(input.content);
  }

  if (input.metadata !== undefined) {
    // @ts-ignore overriding mixed type
    page.metadata = input.metadata;
  }

  page.parentPage = nextParentId;
  page.path = nextPath;
  page.depth = nextDepth;
  page.updatedBy = toObjectId(user.id);
  page.version += 1;

  await page.save();

  if (originalPath !== nextPath) {
    const newPrefix = buildPath(nextPath, page._id.toString());
    await updateDescendantPaths(String(page.space), oldPrefix, newPrefix);
  }

  return Page.findById(page._id)
    .populate('createdBy', 'name email role')
    .populate('updatedBy', 'name email role');
};

export const deletePage = async (pageId: string, user: AuthUser): Promise<{ deletedCount: number }> => {
  const { page } = await assertPageAccess(pageId, user, 'Editor');

  const pagePrefix = buildPath(page.path, page._id.toString());
  const matchCondition = {
    space: page.space,
    $or: [{ _id: page._id }, { path: { $regex: `^${escapeRegExp(pagePrefix)}` } }],
  };

  const session = await mongoose.startSession();
  let deletedCount = 0;

  try {
    await session.withTransaction(async () => {
      // Stream _id of pages to delete in small chunks to avoid loading all into memory
      const cursor = Page.find(matchCondition).select('_id').session(session).cursor();
      const BATCH_SIZE = 1000;
      let batchIds: Types.ObjectId[] = [];

      for await (const doc of cursor) {
        batchIds.push(doc._id as Types.ObjectId);
        if (batchIds.length >= BATCH_SIZE) {
          await Promise.all([
            Comment.deleteMany({ page: { $in: batchIds } }).session(session),
            PageVersion.deleteMany({ page: { $in: batchIds } }).session(session),
            Attachment.deleteMany({ pageId: { $in: batchIds } }).session(session),
          ]);
          batchIds = [];
        }
      }

      if (batchIds.length > 0) {
        await Promise.all([
          Comment.deleteMany({ page: { $in: batchIds } }).session(session),
          PageVersion.deleteMany({ page: { $in: batchIds } }).session(session),
          Attachment.deleteMany({ pageId: { $in: batchIds } }).session(session),
        ]);
      }

      // Single query to delete all pages matching the prefix
      const deleted = await Page.deleteMany(matchCondition).session(session);
      deletedCount = deleted.deletedCount ?? 0;
    });
  } finally {
    await session.endSession();
  }

  await recordAuditLog({
    actorId: user.id,
    action: 'page.delete',
    resourceType: 'page',
    resourceId: page._id.toString(),
    before: { title: page.title, space: String(page.space), path: page.path },
    after: { deletedCount },
  });

  return {
    deletedCount,
  };
};

export const listPageVersions = async (pageId: string, user: AuthUser) => {
  const { page } = await assertPageAccess(pageId, user, 'Viewer');

  return PageVersion.find({ page: page._id })
    .sort({ versionNumber: -1 })
    .populate('changedBy', 'name email role');
};

export const restorePageVersion = async (
  pageId: string,
  versionNumber: number,
  user: AuthUser,
) => {
  const { page } = await assertPageAccess(pageId, user, 'Editor');

  const versionToRestore = await PageVersion.findOne({
    page: page._id,
    versionNumber,
  });

  if (!versionToRestore) {
    throw new AppError('Requested page version does not exist', 404, 'PAGE_VERSION_NOT_FOUND');
  }

  await snapshotPageVersion(
    page,
    `Snapshot before restoring version ${versionNumber}`,
  );

  page.title = versionToRestore.title;
  page.content = versionToRestore.content;
  // @ts-ignore
  page.metadata = versionToRestore.metadata;
  page.updatedBy = toObjectId(user.id);
  page.version += 1;

  await page.save();

  return Page.findById(page._id)
    .populate('createdBy', 'name email role')
    .populate('updatedBy', 'name email role');
};

export const searchPages = async (
  spaceId: string,
  input: PageSearchInput,
  user: AuthUser,
) => {
  await assertSpaceAccess(spaceId, user, 'Viewer');

  const query = input.query.trim();
  const limit = input.limit ?? 20;

  const textResults = await Page.find({
    space: spaceId,
    $text: { $search: query },
  })
    .select('title parentPage updatedAt version')
    .limit(limit)
    .sort({ updatedAt: -1 });

  if (textResults.length > 0) {
    return textResults;
  }

  const regex = new RegExp(escapeRegExp(query), 'i');
  return Page.find({
    space: spaceId,
    $or: [
      { title: regex },
      { content: regex },
    ],
  })
    .select('title parentPage updatedAt version')
    .limit(limit)
    .sort({ updatedAt: -1 });
};

export const getPageBreadcrumbs = async (pageId: string, user: AuthUser) => {
  const { page } = await assertPageAccess(pageId, user, 'Viewer');

  const ancestorIds = page.path.split('/').filter(Boolean);
  const ancestors = ancestorIds.length
    ? await Page.find({ _id: { $in: ancestorIds } }).select('title')
    : [];

  const ancestorMap = new Map(ancestors.map((ancestor) => [ancestor._id.toString(), ancestor]));

  const orderedAncestors = ancestorIds
    .map((ancestorId) => ancestorMap.get(ancestorId))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const breadcrumbs = orderedAncestors.map((ancestor) => ({
    _id: ancestor._id.toString(),
    title: ancestor.title,
  }));

  breadcrumbs.push({
    _id: page._id.toString(),
    title: page.title,
  });

  return breadcrumbs;
};
