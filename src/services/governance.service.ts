import bcrypt from 'bcryptjs';
import type { GlobalRole, ResourceRole } from '../constants/roles';
import {
  AuditLog,
  PermissionGrant,
  Product,
  Project,
  User,
} from '../models';
import type { GrantEffect, ResourceType, SubjectType } from '../models/PermissionGrant';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';
import { recordAuditLog } from './audit.service';
import { assertCan } from './permission.service';

export const listProjectsForUser = async (user: AuthUser) => {
  if (user.role === 'SUPER_ADMIN') {
    return Project.find().sort({ updatedAt: -1 }).populate('ownerId', 'name email role');
  }

  const subjectOr = [{ subjectType: 'user', subjectId: user.id }];
  if (user.groupIds && user.groupIds.length > 0) {
    subjectOr.push({ subjectType: 'group', subjectId: { $in: user.groupIds } as unknown as string });
  }

  const grantedIds = await PermissionGrant.find({
    resourceType: 'project',
    effect: 'allow',
    $or: subjectOr,
  }).distinct('resourceId');

  const conditions: Record<string, unknown>[] = [{ _id: { $in: grantedIds } }];
  if (user.role === 'ADMIN') {
    conditions.push({ ownerId: user.id }, { memberIds: user.id });
  }

  return Project.find({ $or: conditions })
    .sort({ updatedAt: -1 })
    .populate('ownerId', 'name email role');
};

export const createProject = async (
  input: { name: string; description?: string; memberIds?: string[] },
  user: AuthUser,
  ip = '',
) => {
  if (user.role === 'MEMBER') {
    throw new AppError('Members cannot create projects', 403, 'PROJECT_CREATE_FORBIDDEN');
  }

  const project = await Project.create({
    name: input.name.trim(),
    description: input.description?.trim() ?? '',
    ownerId: user.id,
    memberIds: input.memberIds ?? [],
  });

  await recordAuditLog({
    actorId: user.id,
    action: 'project.create',
    resourceType: 'project',
    resourceId: project._id.toString(),
    before: null,
    after: { name: project.name, ownerId: user.id, memberIds: project.memberIds },
    ip,
  });

  return project;
};

export const getProjectById = async (projectId: string, user: AuthUser) => {
  const { project } = await assertCan(user, 'viewer', { type: 'project', id: projectId });
  return project;
};

export const updateProject = async (
  projectId: string,
  input: { name?: string; description?: string; memberIds?: string[] },
  user: AuthUser,
) => {
  const { project } = await assertCan(user, 'admin', { type: 'project', id: projectId });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  if (input.name !== undefined) project.name = input.name.trim();
  if (input.description !== undefined) project.description = input.description.trim();
  if (input.memberIds !== undefined) {
    project.memberIds = input.memberIds as unknown as typeof project.memberIds;
  }

  await project.save();
  return project;
};

export const deleteProject = async (projectId: string, user: AuthUser, ip = ''): Promise<void> => {
  const { project } = await assertCan(user, 'admin', { type: 'project', id: projectId });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const before = { name: project.name, ownerId: String(project.ownerId) };
  await PermissionGrant.deleteMany({ resourceType: 'project', resourceId: project._id });
  await Project.deleteOne({ _id: project._id });

  await recordAuditLog({
    actorId: user.id,
    action: 'project.delete',
    resourceType: 'project',
    resourceId: projectId,
    before,
    after: null,
    ip,
  });
};

export const listProductsForUser = async (user: AuthUser) => {
  if (user.role === 'SUPER_ADMIN') {
    return Product.find().sort({ updatedAt: -1 }).populate('ownerId', 'name email role');
  }

  const subjectOr = [{ subjectType: 'user', subjectId: user.id }];
  if (user.groupIds && user.groupIds.length > 0) {
    subjectOr.push({ subjectType: 'group', subjectId: { $in: user.groupIds } as unknown as string });
  }

  const grantedIds = await PermissionGrant.find({
    resourceType: 'product',
    effect: 'allow',
    $or: subjectOr,
  }).distinct('resourceId');

  const conditions: Record<string, unknown>[] = [{ _id: { $in: grantedIds } }];

  if (user.role === 'ADMIN') {
    const assignedProjectIds = await Project.find({
      $or: [{ ownerId: user.id }, { memberIds: user.id }],
    }).distinct('_id');

    conditions.push({ ownerId: user.id });
    if (assignedProjectIds.length > 0) {
      conditions.push({ projectId: { $in: assignedProjectIds } });
    }
  }

  return Product.find({ $or: conditions })
    .sort({ updatedAt: -1 })
    .populate('ownerId', 'name email role');
};

export const createProduct = async (
  input: { name: string; description?: string; projectId: string },
  user: AuthUser,
  ip = '',
) => {
  await assertCan(user, 'admin', { type: 'project', id: input.projectId });
  const projectExists = await Project.exists({ _id: input.projectId });
  if (!projectExists) {
    throw new AppError('Parent project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const product = await Product.create({
    name: input.name.trim(),
    description: input.description?.trim() ?? '',
    projectId: input.projectId,
    ownerId: user.id,
  });

  await recordAuditLog({
    actorId: user.id,
    action: 'product.create',
    resourceType: 'product',
    resourceId: product._id.toString(),
    before: null,
    after: { name: product.name, projectId: input.projectId, ownerId: user.id },
    ip,
  });

  return product;
};

export const getProductById = async (productId: string, user: AuthUser) => {
  const { product } = await assertCan(user, 'viewer', { type: 'product', id: productId });
  return product;
};

export const updateProduct = async (
  productId: string,
  input: { name?: string; description?: string },
  user: AuthUser,
) => {
  const { product } = await assertCan(user, 'admin', { type: 'product', id: productId });
  if (!product) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  if (input.name !== undefined) product.name = input.name.trim();
  if (input.description !== undefined) product.description = input.description.trim();

  await product.save();
  return product;
};

export const deleteProduct = async (productId: string, user: AuthUser, ip = ''): Promise<void> => {
  const { product } = await assertCan(user, 'admin', { type: 'product', id: productId });
  if (!product) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const before = { name: product.name, projectId: String(product.projectId) };
  await PermissionGrant.deleteMany({ resourceType: 'product', resourceId: product._id });
  await Product.deleteOne({ _id: product._id });

  await recordAuditLog({
    actorId: user.id,
    action: 'product.delete',
    resourceType: 'product',
    resourceId: productId,
    before,
    after: null,
    ip,
  });
};

export const listPermissionGrants = async (
  resourceType: ResourceType,
  resourceId: string,
  actor: AuthUser,
) => {
  await assertCan(actor, 'admin', { type: resourceType, id: resourceId });
  return PermissionGrant.find({ resourceType, resourceId }).sort({ updatedAt: -1 });
};

export const upsertPermissionGrant = async (
  input: {
    subjectType: SubjectType;
    subjectId: string;
    resourceType: ResourceType;
    resourceId: string;
    role: ResourceRole;
    effect: GrantEffect;
  },
  actor: AuthUser,
  ip = '',
) => {
  await assertCan(actor, 'admin', { type: input.resourceType, id: input.resourceId });

  const existing = await PermissionGrant.findOne({
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
  });

  const before = existing
    ? { role: existing.role, effect: existing.effect, subjectType: existing.subjectType, subjectId: existing.subjectId }
    : null;

  const grant = await PermissionGrant.findOneAndUpdate(
    {
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
    },
    {
      $set: {
        role: input.role,
        effect: input.effect,
      },
    },
    { upsert: true, new: true },
  );

  await recordAuditLog({
    actorId: actor.id,
    action: 'permission.grant',
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    before,
    after: {
      subjectType: grant.subjectType,
      subjectId: grant.subjectId,
      role: grant.role,
      effect: grant.effect,
    },
    ip,
  });

  return grant;
};

export const revokePermissionGrant = async (grantId: string, actor: AuthUser, ip = ''): Promise<void> => {
  const grant = await PermissionGrant.findById(grantId);
  if (!grant) {
    throw new AppError('Permission grant not found', 404, 'GRANT_NOT_FOUND');
  }

  await assertCan(actor, 'admin', {
    type: grant.resourceType,
    id: grant.resourceId.toString(),
  });

  const before = {
    subjectType: grant.subjectType,
    subjectId: grant.subjectId,
    role: grant.role,
    effect: grant.effect,
  };

  await PermissionGrant.deleteOne({ _id: grant._id });

  await recordAuditLog({
    actorId: actor.id,
    action: 'permission.revoke',
    resourceType: grant.resourceType,
    resourceId: grant.resourceId.toString(),
    before,
    after: null,
    ip,
  });
};

export const listAllUsersForSuperAdmin = async () => {
  return User.find().select('-passwordHash').sort({ createdAt: -1 });
};

export const createUserByAdmin = async (
  input: {
    username: string;
    name?: string;
    email?: string;
    password: string;
    role: GlobalRole;
    groupIds?: string[];
  },
  actor: AuthUser,
  ip = '',
) => {
  const normalizedUsername = input.username.trim().toLowerCase();
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : undefined;
  const existing = await User.findOne(
    normalizedEmail
      ? { $or: [{ username: normalizedUsername }, { email: normalizedEmail }] }
      : { username: normalizedUsername },
  );
  if (existing) {
    throw new AppError('Username or email is already registered', 409, 'AUTH_USER_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    username: normalizedUsername,
    name: input.name?.trim() || input.username.trim(),
    ...(normalizedEmail ? { email: normalizedEmail } : {}),
    passwordHash,
    role: input.role,
    groupIds: input.groupIds ?? [],
    isActive: true,
  });

  await recordAuditLog({
    actorId: actor.id,
    action: 'user.create',
    resourceType: 'user',
    resourceId: user._id.toString(),
    before: null,
    after: {
      username: user.username,
      name: user.name,
      email: user.email ?? null,
      role: user.role,
      isActive: user.isActive,
    },
    ip,
  });

  return {
    id: user._id.toString(),
    username: user.username,
    name: user.name,
    email: user.email ?? undefined,
    role: user.role,
    groupIds: user.groupIds,
    isActive: user.isActive,
  };
};

export const updateUserByAdmin = async (
  userId: string,
  input: {
    username?: string;
    name?: string;
    password?: string;
    role?: GlobalRole;
    isActive?: boolean;
  },
  actor: AuthUser,
  ip = '',
) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const before = {
    username: user.username,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
  };

  if (input.username !== undefined) {
    const normalizedUsername = input.username.trim().toLowerCase();
    const conflict = await User.findOne({ username: normalizedUsername, _id: { $ne: user._id } });
    if (conflict) {
      throw new AppError('Username is already taken', 409, 'AUTH_USER_EXISTS');
    }
    user.username = normalizedUsername;
  }

  if (input.name !== undefined) {
    user.name = input.name.trim();
  }

  if (input.password !== undefined) {
    user.passwordHash = await bcrypt.hash(input.password, 12);
  }

  if (input.role !== undefined && user.role === 'SUPER_ADMIN' && input.role !== 'SUPER_ADMIN') {
    const otherSuperAdmins = await User.countDocuments({
      role: 'SUPER_ADMIN',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (otherSuperAdmins === 0) {
      throw new AppError('Cannot demote the last active Super Admin', 400, 'LAST_SUPER_ADMIN_FORBIDDEN');
    }
  }

  if (input.isActive === false && user.role === 'SUPER_ADMIN') {
    const otherSuperAdmins = await User.countDocuments({
      role: 'SUPER_ADMIN',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (otherSuperAdmins === 0) {
      throw new AppError('Cannot deactivate the last active Super Admin', 400, 'LAST_SUPER_ADMIN_FORBIDDEN');
    }
  }

  if (input.role !== undefined) {
    user.role = input.role;
  }

  if (input.isActive !== undefined) {
    user.isActive = input.isActive;
  }

  await user.save({ validateModifiedOnly: true });

  await recordAuditLog({
    actorId: actor.id,
    action: 'user.update',
    resourceType: 'user',
    resourceId: user._id.toString(),
    before,
    after: {
      username: user.username,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
    },
    ip,
  });

  return {
    id: user._id.toString(),
    username: user.username,
    name: user.name,
    email: user.email ?? undefined,
    role: user.role,
    isActive: user.isActive,
  };
};

export const changeUserRole = async (
  userId: string,
  newRole: GlobalRole,
  actor: AuthUser,
  ip = '',
) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (user.role === 'SUPER_ADMIN' && newRole !== 'SUPER_ADMIN') {
    const otherSuperAdmins = await User.countDocuments({
      role: 'SUPER_ADMIN',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (otherSuperAdmins === 0) {
      throw new AppError('Cannot demote the last active Super Admin', 400, 'LAST_SUPER_ADMIN_FORBIDDEN');
    }
  }

  const before = { role: user.role };
  user.role = newRole;
  await user.save({ validateModifiedOnly: true });

  await recordAuditLog({
    actorId: actor.id,
    action: 'user.role_change',
    resourceType: 'user',
    resourceId: user._id.toString(),
    before,
    after: { role: user.role },
    ip,
  });

  return {
    id: user._id.toString(),
    username: user.username,
    name: user.name,
    email: user.email ?? undefined,
    role: user.role,
    isActive: user.isActive,
  };
};

export const deactivateUser = async (userId: string, actor: AuthUser, ip = '') => {
  if (actor.id === userId) {
    throw new AppError('Cannot deactivate your own account', 400, 'USER_SELF_DEACTIVATE_FORBIDDEN');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (user.role === 'SUPER_ADMIN') {
    const otherSuperAdmins = await User.countDocuments({
      role: 'SUPER_ADMIN',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (otherSuperAdmins === 0) {
      throw new AppError('Cannot deactivate the last active Super Admin', 400, 'LAST_SUPER_ADMIN_FORBIDDEN');
    }
  }

  const before = { isActive: user.isActive };
  user.isActive = false;
  await user.save({ validateModifiedOnly: true });

  await recordAuditLog({
    actorId: actor.id,
    action: 'user.deactivate',
    resourceType: 'user',
    resourceId: user._id.toString(),
    before,
    after: { isActive: false },
    ip,
  });

  return {
    id: user._id.toString(),
    username: user.username,
    name: user.name,
    email: user.email ?? undefined,
    role: user.role,
    isActive: user.isActive,
  };
};

export const deleteUser = async (userId: string, actor: AuthUser, ip = ''): Promise<void> => {
  if (actor.id === userId) {
    throw new AppError('Cannot delete your own account', 400, 'USER_SELF_DELETE_FORBIDDEN');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (user.role === 'SUPER_ADMIN') {
    const otherSuperAdmins = await User.countDocuments({
      role: 'SUPER_ADMIN',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (otherSuperAdmins === 0) {
      throw new AppError('Cannot delete the last active Super Admin', 400, 'LAST_SUPER_ADMIN_FORBIDDEN');
    }
  }

  const before = { name: user.name, email: user.email, role: user.role, isActive: user.isActive };
  await User.deleteOne({ _id: user._id });

  await recordAuditLog({
    actorId: actor.id,
    action: 'user.delete',
    resourceType: 'user',
    resourceId: userId,
    before,
    after: null,
    ip,
  });
};

export const listAuditLogs = async (limit = 100) => {
  return AuditLog.find()
    .sort({ timestamp: -1 })
    .limit(Math.min(limit, 500))
    .populate('actorId', 'name email role');
};
