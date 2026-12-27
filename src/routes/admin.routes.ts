import { Router } from 'express';
import {
  adminChangeUserRoleController,
  adminCreateUserController,
  adminDeactivateUserController,
  adminDeleteUserController,
  adminListAuditLogsController,
  adminListProductsController,
  adminListProjectsController,
  adminListUsersController,
  adminUpdateUserController,
  listGrantsController,
  revokeGrantController,
  upsertGrantController,
} from '../controllers/governance.controller';
import { requireGlobalRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  adminCreateUserBodySchema,
  adminUpdateUserBodySchema,
  grantIdParamsSchema,
  listGrantsQuerySchema,
  updateUserRoleBodySchema,
  upsertGrantBodySchema,
  userIdParamsSchema,
} from '../validators/governance.validator';

const adminRoutes = Router();

// Admin & Super Admin oversight (service scopes Admin to assigned projects/products, Super Admin sees all)
adminRoutes.get('/projects', requireGlobalRole('ADMIN'), adminListProjectsController);
adminRoutes.get('/products', requireGlobalRole('ADMIN'), adminListProductsController);

// Super Admin-only oversight & user governance
adminRoutes.get('/users', requireGlobalRole('SUPER_ADMIN'), adminListUsersController);
adminRoutes.post(
  '/users',
  requireGlobalRole('SUPER_ADMIN'),
  validate({ body: adminCreateUserBodySchema }),
  adminCreateUserController,
);
adminRoutes.patch(
  '/users/:userId',
  requireGlobalRole('SUPER_ADMIN'),
  validate({ params: userIdParamsSchema, body: adminUpdateUserBodySchema }),
  adminUpdateUserController,
);
adminRoutes.patch(
  '/users/:userId/role',
  requireGlobalRole('SUPER_ADMIN'),
  validate({ params: userIdParamsSchema, body: updateUserRoleBodySchema }),
  adminChangeUserRoleController,
);
adminRoutes.patch(
  '/users/:userId/deactivate',
  requireGlobalRole('SUPER_ADMIN'),
  validate({ params: userIdParamsSchema }),
  adminDeactivateUserController,
);
adminRoutes.delete(
  '/users/:userId',
  requireGlobalRole('SUPER_ADMIN'),
  validate({ params: userIdParamsSchema }),
  adminDeleteUserController,
);
adminRoutes.get('/audit-logs', requireGlobalRole('SUPER_ADMIN'), adminListAuditLogsController);

// Permission grant/revoke endpoints (Admin of target resource or Super Admin)
adminRoutes.get(
  '/grants',
  requireGlobalRole('ADMIN'),
  validate({ query: listGrantsQuerySchema }),
  listGrantsController,
);
adminRoutes.post(
  '/grants',
  requireGlobalRole('ADMIN'),
  validate({ body: upsertGrantBodySchema }),
  upsertGrantController,
);
adminRoutes.delete(
  '/grants/:grantId',
  requireGlobalRole('ADMIN'),
  validate({ params: grantIdParamsSchema }),
  revokeGrantController,
);

export default adminRoutes;
