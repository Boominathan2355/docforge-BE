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

pageRoutes.get('/spaces/:spaceId/pages/tree', validate({ params: spacePagesParamsSchema }), listPageTreeController);
pageRoutes.get(
  '/spaces/:spaceId/pages/search',
  validate({ params: spacePagesParamsSchema, query: pageSearchQuerySchema }),
  searchPagesController,
);
pageRoutes.post(
  '/spaces/:spaceId/pages',
  validate({ params: spacePagesParamsSchema, body: createPageBodySchema }),
  createPageController,
);

pageRoutes.get('/pages/:pageId', validate({ params: pageIdParamsSchema }), getPageController);
pageRoutes.get('/pages/:pageId/children', validate({ params: pageIdParamsSchema }), getPageChildrenController);
pageRoutes.patch('/pages/:pageId', validate({ params: pageIdParamsSchema, body: updatePageBodySchema }), updatePageController);
pageRoutes.delete('/pages/:pageId', validate({ params: pageIdParamsSchema }), deletePageController);
pageRoutes.get('/pages/:pageId/versions', validate({ params: pageIdParamsSchema }), listPageVersionsController);
pageRoutes.post(
  '/pages/:pageId/versions/:versionNumber/restore',
  validate({ params: restoreVersionParamsSchema }),
  restorePageVersionController,
);
pageRoutes.get('/pages/:pageId/breadcrumbs', validate({ params: pageIdParamsSchema }), getPageBreadcrumbsController);

export default pageRoutes;
