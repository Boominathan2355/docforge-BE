import { Router } from 'express';
import {
  addMemberController,
  createSpaceController,
  deleteSpaceController,
  getSpaceController,
  listSpacesController,
  removeMemberController,
  updateMemberController,
  updateSpaceController,
} from '../controllers/space.controller';
import { requirePermission } from '../middlewares/permission.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  addMemberBodySchema,
  createSpaceBodySchema,
  memberParamsSchema,
  spaceIdParamsSchema,
  updateMemberBodySchema,
  updateSpaceBodySchema,
} from '../validators/space.validator';

const spaceRoutes = Router();

spaceRoutes.get('/', listSpacesController);
spaceRoutes.post('/', validate({ body: createSpaceBodySchema }), createSpaceController);
spaceRoutes.get(
  '/:spaceId',
  validate({ params: spaceIdParamsSchema }),
  requirePermission('view', 'space', 'spaceId'),
  getSpaceController,
);
spaceRoutes.patch(
  '/:spaceId',
  validate({ params: spaceIdParamsSchema, body: updateSpaceBodySchema }),
  requirePermission('admin', 'space', 'spaceId'),
  updateSpaceController,
);
spaceRoutes.delete(
  '/:spaceId',
  validate({ params: spaceIdParamsSchema }),
  requirePermission('admin', 'space', 'spaceId'),
  deleteSpaceController,
);
spaceRoutes.post(
  '/:spaceId/members',
  validate({ params: spaceIdParamsSchema, body: addMemberBodySchema }),
  requirePermission('admin', 'space', 'spaceId'),
  addMemberController,
);
spaceRoutes.patch(
  '/:spaceId/members/:memberId',
  validate({ params: memberParamsSchema, body: updateMemberBodySchema }),
  requirePermission('admin', 'space', 'spaceId'),
  updateMemberController,
);
spaceRoutes.delete(
  '/:spaceId/members/:memberId',
  validate({ params: memberParamsSchema }),
  requirePermission('admin', 'space', 'spaceId'),
  removeMemberController,
);

export default spaceRoutes;
