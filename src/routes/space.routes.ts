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
spaceRoutes.get('/:spaceId', validate({ params: spaceIdParamsSchema }), getSpaceController);
spaceRoutes.patch(
  '/:spaceId',
  validate({ params: spaceIdParamsSchema, body: updateSpaceBodySchema }),
  updateSpaceController,
);
spaceRoutes.delete('/:spaceId', validate({ params: spaceIdParamsSchema }), deleteSpaceController);
spaceRoutes.post(
  '/:spaceId/members',
  validate({ params: spaceIdParamsSchema, body: addMemberBodySchema }),
  addMemberController,
);
spaceRoutes.patch(
  '/:spaceId/members/:memberId',
  validate({ params: memberParamsSchema, body: updateMemberBodySchema }),
  updateMemberController,
);
spaceRoutes.delete(
  '/:spaceId/members/:memberId',
  validate({ params: memberParamsSchema }),
  removeMemberController,
);

export default spaceRoutes;
