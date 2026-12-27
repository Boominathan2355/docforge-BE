import type { Request, Response } from 'express';
import {
  changeUserRole,
  createProduct,
  createProject,
  createUserByAdmin,
  deactivateUser,
  deleteProduct,
  deleteProject,
  deleteUser,
  getProductById,
  getProjectById,
  listAllUsersForSuperAdmin,
  listAuditLogs,
  listPermissionGrants,
  listProductsForUser,
  listProjectsForUser,
  revokePermissionGrant,
  updateProduct,
  updateProject,
  updateUserByAdmin,
  upsertPermissionGrant,
} from '../services/governance.service';
import type { AuthenticatedRequest } from '../types/http';
import { asyncHandler } from '../utils/asyncHandler';

export const listProjectsController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const projects = await listProjectsForUser(authReq.user);
  res.status(200).json({ projects });
});

export const createProjectController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const project = await createProject(req.body, authReq.user, req.ip);
  res.status(201).json({ project });
});

export const getProjectController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const project = await getProjectById(req.params.projectId, authReq.user);
  res.status(200).json({ project });
});

export const updateProjectController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const project = await updateProject(req.params.projectId, req.body, authReq.user);
  res.status(200).json({ project });
});

export const deleteProjectController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await deleteProject(req.params.projectId, authReq.user, req.ip);
  res.status(200).json({ message: 'Project deleted successfully' });
});

export const listProductsController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const products = await listProductsForUser(authReq.user);
  res.status(200).json({ products });
});

export const createProductController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const product = await createProduct(req.body, authReq.user, req.ip);
  res.status(201).json({ product });
});

export const getProductController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const product = await getProductById(req.params.productId, authReq.user);
  res.status(200).json({ product });
});

export const updateProductController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const product = await updateProduct(req.params.productId, req.body, authReq.user);
  res.status(200).json({ product });
});

export const deleteProductController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await deleteProduct(req.params.productId, authReq.user, req.ip);
  res.status(200).json({ message: 'Product deleted successfully' });
});

export const listGrantsController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const resourceType = String(req.query.resourceType) as 'project' | 'product' | 'space' | 'page';
  const resourceId = String(req.query.resourceId);
  const grants = await listPermissionGrants(resourceType, resourceId, authReq.user);
  res.status(200).json({ grants });
});

export const upsertGrantController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const grant = await upsertPermissionGrant(req.body, authReq.user, req.ip);
  res.status(200).json({ grant });
});

export const revokeGrantController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await revokePermissionGrant(req.params.grantId, authReq.user, req.ip);
  res.status(200).json({ message: 'Permission grant revoked' });
});

export const adminListProjectsController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const projects = await listProjectsForUser(authReq.user);
  res.status(200).json({ projects });
});

export const adminListProductsController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const products = await listProductsForUser(authReq.user);
  res.status(200).json({ products });
});

export const adminListUsersController = asyncHandler(async (_req: Request, res: Response) => {
  const users = await listAllUsersForSuperAdmin();
  res.status(200).json({ users });
});

export const adminCreateUserController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const user = await createUserByAdmin(req.body, authReq.user, req.ip);
  res.status(201).json({ user });
});

export const adminUpdateUserController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const user = await updateUserByAdmin(req.params.userId, req.body, authReq.user, req.ip);
  res.status(200).json({ user });
});

export const adminChangeUserRoleController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const user = await changeUserRole(req.params.userId, req.body.role, authReq.user, req.ip);
  res.status(200).json({ user });
});

export const adminDeactivateUserController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const user = await deactivateUser(req.params.userId, authReq.user, req.ip);
  res.status(200).json({ user });
});

export const adminDeleteUserController = asyncHandler(async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await deleteUser(req.params.userId, authReq.user, req.ip);
  res.status(200).json({ message: 'User deleted successfully' });
});

export const adminListAuditLogsController = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit ?? 100);
  const logs = await listAuditLogs(Number.isFinite(limit) ? limit : 100);
  res.status(200).json({ logs });
});
