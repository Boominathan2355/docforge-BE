import { Router } from 'express';
import {
  createProjectController,
  deleteProjectController,
  getProjectController,
  listProjectsController,
  updateProjectController,
} from '../controllers/governance.controller';
import { requirePermission } from '../middlewares/permission.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createProjectBodySchema,
  projectIdParamsSchema,
  updateProjectBodySchema,
} from '../validators/governance.validator';

const projectRoutes = Router();

projectRoutes.get('/', listProjectsController);
projectRoutes.post('/', validate({ body: createProjectBodySchema }), createProjectController);
projectRoutes.get(
  '/:projectId',
  validate({ params: projectIdParamsSchema }),
  requirePermission('view', 'project', 'projectId'),
  getProjectController,
);
projectRoutes.patch(
  '/:projectId',
  validate({ params: projectIdParamsSchema, body: updateProjectBodySchema }),
  requirePermission('admin', 'project', 'projectId'),
  updateProjectController,
);
projectRoutes.delete(
  '/:projectId',
  validate({ params: projectIdParamsSchema }),
  requirePermission('admin', 'project', 'projectId'),
  deleteProjectController,
);

export default projectRoutes;
