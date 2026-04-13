import type { RequestHandler } from 'express';
import {
  createPage,
  deletePage,
  getPageBreadcrumbs,
  getPageById,
  getPageChildren,
  listPageTree,
  listPageVersions,
  restorePageVersion,
  searchPages,
  updatePage,
} from '../services/page.service';
import type { AuthenticatedRequest } from '../types/http';
import { asyncHandler } from '../utils/asyncHandler';

export const listPageTreeController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 50;

  const result = await listPageTree(req.params.spaceId, authRequest.user, page, limit);
  res.status(200).json(result);
});

export const getPageChildrenController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 50;

  const result = await getPageChildren(req.params.pageId, authRequest.user, page, limit);
  res.status(200).json(result);
});

export const createPageController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const page = await createPage(req.params.spaceId, req.body, authRequest.user);
  res.status(201).json({ page });
});

export const getPageController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const page = await getPageById(req.params.pageId, authRequest.user);
  res.status(200).json({ page });
});

export const updatePageController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const page = await updatePage(req.params.pageId, req.body, authRequest.user);
  res.status(200).json({ page });
});

export const deletePageController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const result = await deletePage(req.params.pageId, authRequest.user);
  res.status(200).json(result);
});

export const listPageVersionsController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const versions = await listPageVersions(req.params.pageId, authRequest.user);
  res.status(200).json({ versions });
});

export const restorePageVersionController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const versionNumber = Number(req.params.versionNumber);
  const page = await restorePageVersion(req.params.pageId, versionNumber, authRequest.user);
  res.status(200).json({ page });
});

export const searchPagesController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const query = String(req.query.q ?? '');
  const limit = req.query.limit ? Number(req.query.limit) : undefined;

  const pages = await searchPages(
    req.params.spaceId,
    {
      query,
      limit,
    },
    authRequest.user,
  );

  res.status(200).json({ pages });
});

export const getPageBreadcrumbsController: RequestHandler = asyncHandler(async (req, res) => {
  const authRequest = req as AuthenticatedRequest;
  const breadcrumbs = await getPageBreadcrumbs(req.params.pageId, authRequest.user);
  res.status(200).json({ breadcrumbs });
});
