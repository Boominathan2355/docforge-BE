import { Router } from 'express';
import {
  createPageController,
  deletePageController,
  getPageBreadcrumbsController,
  getPageController,
  listPageTreeController,
  getPageChildrenController,
  listPageVersionsController,
  restorePageVersionController,
  searchPagesController,
  updatePageController,
} from '../controllers/page.controller';
import { requirePermission } from '../middlewares/permission.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createPageBodySchema,
  pageIdParamsSchema,
  pageSearchQuerySchema,
  restoreVersionParamsSchema,
  spacePagesParamsSchema,
  updatePageBodySchema,
} from '../validators/page.validator';

const pageRoutes = Router();

pageRoutes.get(
  '/spaces/:spaceId/pages/tree',
  validate({ params: spacePagesParamsSchema }),
  requirePermission('view', 'space', 'spaceId'),
  listPageTreeController,
);
pageRoutes.get(
  '/spaces/:spaceId/pages/search',
  validate({ params: spacePagesParamsSchema, query: pageSearchQuerySchema }),
  requirePermission('view', 'space', 'spaceId'),
  searchPagesController,
);
pageRoutes.post(
  '/spaces/:spaceId/pages',
  validate({ params: spacePagesParamsSchema, body: createPageBodySchema }),
  requirePermission('edit', 'space', 'spaceId'),
  createPageController,
);

pageRoutes.get(
  '/pages/:pageId',
  validate({ params: pageIdParamsSchema }),
  requirePermission('view', 'page', 'pageId'),
  getPageController,
);
pageRoutes.get(
  '/pages/:pageId/children',
  validate({ params: pageIdParamsSchema }),
  requirePermission('view', 'page', 'pageId'),
  getPageChildrenController,
);
pageRoutes.patch(
  '/pages/:pageId',
  validate({ params: pageIdParamsSchema, body: updatePageBodySchema }),
  requirePermission('edit', 'page', 'pageId'),
  updatePageController,
);
pageRoutes.delete(
  '/pages/:pageId',
  validate({ params: pageIdParamsSchema }),
  requirePermission('edit', 'page', 'pageId'),
  deletePageController,
);
pageRoutes.get(
  '/pages/:pageId/versions',
  validate({ params: pageIdParamsSchema }),
  requirePermission('view', 'page', 'pageId'),
  listPageVersionsController,
);
pageRoutes.post(
  '/pages/:pageId/versions/:versionNumber/restore',
  validate({ params: restoreVersionParamsSchema }),
  requirePermission('edit', 'page', 'pageId'),
  restorePageVersionController,
);
pageRoutes.get(
  '/pages/:pageId/breadcrumbs',
  validate({ params: pageIdParamsSchema }),
  requirePermission('view', 'page', 'pageId'),
  getPageBreadcrumbsController,
);

export default pageRoutes;
