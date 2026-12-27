import type { HydratedDocument } from 'mongoose';
import {
  hasResourceRoleAtLeast,
  normalizeResourceRole,
  type LegacyRoleInput,
  type ResourceRole,
} from '../constants/roles';
import { Page, PermissionGrant, Product, Project, Space } from '../models';
import type { PageDocument } from '../models/Page';
import type { GrantEffect, ResourceType, SubjectType } from '../models/PermissionGrant';
import type { ProductDocument } from '../models/Product';
import type { ProjectDocument } from '../models/Project';
import type { SpaceDocument } from '../models/Space';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';

export type HydratedSpace = HydratedDocument<SpaceDocument>;
export type HydratedPage = HydratedDocument<PageDocument>;
export type HydratedProduct = HydratedDocument<ProductDocument>;
export type HydratedProject = HydratedDocument<ProjectDocument>;

export type PermissionAction =
  | 'view'
  | 'read'
  | 'edit'
  | 'write'
  | 'delete'
  | 'manage'
  | 'admin'
  | LegacyRoleInput;

export interface ResourceRef {
  type: ResourceType;
  id: string;
}

export interface GrantEntry {
  subjectType: SubjectType;
  subjectId: string;
  resourceType: ResourceType;
  resourceId: string;
  role: ResourceRole;
  effect: GrantEffect;
}

export interface HierarchyNode {
  type: ResourceType;
  id: string;
  implicitGrants?: GrantEntry[];
}

export interface ResolvePermissionInput {
  user: Pick<AuthUser, 'id' | 'role' | 'groupIds'>;
  action: PermissionAction;
  chain: HierarchyNode[]; // Ordered nearest-first: e.g. [page, space, product, project]
  grants: GrantEntry[];
}

export interface PermissionResolution {
  allowed: boolean;
  effectiveRole: ResourceRole | null;
  reason:
    | 'SUPER_ADMIN_BYPASS'
    | 'EXPLICIT_GRANT'
    | 'INHERITED_GRANT'
    | 'EXPLICIT_DENY'
    | 'INSUFFICIENT_ROLE'
    | 'NO_MATCHING_GRANT';
  matchedLevel?: ResourceType;
}

const ROLE_WEIGHT: Record<ResourceRole, number> = {
  viewer: 1,
  editor: 2,
  admin: 3,
};

export const actionToRequiredRole = (action: PermissionAction): ResourceRole => {
  const lower = action.toLowerCase();
  if (lower === 'view' || lower === 'read' || lower === 'viewer') {
    return 'viewer';
  }
  if (lower === 'edit' || lower === 'write' || lower === 'editor') {
    return 'editor';
  }
  return 'admin';
};

/**
 * Pure layered permission resolver.
 * Evaluation order:
 *   1. Super Admin -> always allow (bypasses denies)
 *   2. Explicit resource-level grant (user/group)
 *   3. Nearest ancestor grant walking up Page -> Space -> Product -> Project
 *   4. Global role default (none for ungranted Admin/Member)
 *   5. Deny
 */
export const resolveEffectivePermission = (input: ResolvePermissionInput): PermissionResolution => {
  const { user, action, chain, grants } = input;
  const requiredRole = actionToRequiredRole(action);

  // 1. Super Admin always allows and bypasses all denies
  if (user.role === 'SUPER_ADMIN') {
    return {
      allowed: true,
      effectiveRole: 'admin',
      reason: 'SUPER_ADMIN_BYPASS',
    };
  }

  const userGroups = new Set((user.groupIds ?? []).map(String));
  const targetType = chain[0]?.type;

  const matchesSubject = (grant: GrantEntry): boolean => {
    if (grant.subjectType === 'user') {
      return String(grant.subjectId) === String(user.id);
    }
    return userGroups.has(String(grant.subjectId));
  };

  // 2 & 3. Walk nearest-first: Page -> Space -> Product -> Project
  for (const node of chain) {
    const levelGrants = [
      ...grants.filter(
        (g) => g.resourceType === node.type && String(g.resourceId) === String(node.id),
      ),
      ...(node.implicitGrants ?? []),
    ].filter(matchesSubject);

    if (levelGrants.length === 0) {
      continue;
    }

    // Explicit deny overrides allow at the same level
    const blockingDeny = levelGrants.find(
      (g) =>
        g.effect === 'deny' &&
        ROLE_WEIGHT[requiredRole] >= ROLE_WEIGHT[normalizeResourceRole(g.role)],
    );

    if (blockingDeny) {
      return {
        allowed: false,
        effectiveRole: null,
        reason: 'EXPLICIT_DENY',
        matchedLevel: node.type,
      };
    }

    const allows = levelGrants.filter((g) => g.effect === 'allow');
    if (allows.length === 0) {
      // Only non-blocking denies existed at this level; continue walking up or deny
      continue;
    }

    let highestRole: ResourceRole = 'viewer';
    let maxWeight = 0;
    for (const allowGrant of allows) {
      const normalized = normalizeResourceRole(allowGrant.role);
      const weight = ROLE_WEIGHT[normalized];
      if (weight > maxWeight) {
        maxWeight = weight;
        highestRole = normalized;
      }
    }

    if (ROLE_WEIGHT[highestRole] >= ROLE_WEIGHT[requiredRole]) {
      return {
        allowed: true,
        effectiveRole: highestRole,
        reason: node.type === targetType ? 'EXPLICIT_GRANT' : 'INHERITED_GRANT',
        matchedLevel: node.type,
      };
    }

    // Per-level override: closer level has an explicit allow below requiredRole
    return {
      allowed: false,
      effectiveRole: highestRole,
      reason: 'INSUFFICIENT_ROLE',
      matchedLevel: node.type,
    };
  }

  // 4 & 5. Global role default (Admin/Member with no grant or assignment) -> Deny
  return {
    allowed: false,
    effectiveRole: null,
    reason: 'NO_MATCHING_GRANT',
  };
};

const buildProjectNode = (project: HydratedProject, user: AuthUser): HierarchyNode => {
  const implicitGrants: GrantEntry[] = [];
  const projectId = project._id.toString();

  if (String(project.ownerId) === String(user.id)) {
    implicitGrants.push({
      subjectType: 'user',
      subjectId: user.id,
      resourceType: 'project',
      resourceId: projectId,
      role: 'admin',
      effect: 'allow',
    });
  } else if (
    user.role === 'ADMIN' &&
    project.memberIds.some((memberId) => String(memberId) === String(user.id))
  ) {
    implicitGrants.push({
      subjectType: 'user',
      subjectId: user.id,
      resourceType: 'project',
      resourceId: projectId,
      role: 'admin',
      effect: 'allow',
    });
  }

  return {
    type: 'project',
    id: projectId,
    implicitGrants,
  };
};

const buildProductNode = (product: HydratedProduct, user: AuthUser): HierarchyNode => {
  const implicitGrants: GrantEntry[] = [];
  const productId = product._id.toString();

  if (String(product.ownerId) === String(user.id)) {
    implicitGrants.push({
      subjectType: 'user',
      subjectId: user.id,
      resourceType: 'product',
      resourceId: productId,
      role: 'admin',
      effect: 'allow',
    });
  }

  return {
    type: 'product',
    id: productId,
    implicitGrants,
  };
};

const buildSpaceNode = (space: HydratedSpace): HierarchyNode => {
  const implicitGrants: GrantEntry[] = [];
  const spaceId = space._id.toString();

  if (space.createdBy) {
    implicitGrants.push({
      subjectType: 'user',
      subjectId: String(space.createdBy),
      resourceType: 'space',
      resourceId: spaceId,
      role: 'admin',
      effect: 'allow',
    });
  }

  for (const member of space.members) {
    implicitGrants.push({
      subjectType: 'user',
      subjectId: String(member.user),
      resourceType: 'space',
      resourceId: spaceId,
      role: normalizeResourceRole(member.role),
      effect: 'allow',
    });
  }

  return {
    type: 'space',
    id: spaceId,
    implicitGrants,
  };
};

const loadHierarchyChain = async (
  resource: ResourceRef,
  user: AuthUser,
): Promise<{
  chain: HierarchyNode[];
  page?: HydratedPage;
  space?: HydratedSpace;
  product?: HydratedProduct;
  project?: HydratedProject;
}> => {
  const chain: HierarchyNode[] = [];
  let page: HydratedPage | undefined;
  let space: HydratedSpace | undefined;
  let product: HydratedProduct | undefined;
  let project: HydratedProject | undefined;

  if (resource.type === 'page') {
    const foundPage = await Page.findById(resource.id);
    if (!foundPage) {
      throw new AppError('Page not found', 404, 'PAGE_NOT_FOUND');
    }
    page = foundPage;
    chain.push({ type: 'page', id: foundPage._id.toString() });

    const foundSpace = await Space.findById(foundPage.space);
    if (!foundSpace) {
      throw new AppError('Space not found', 404, 'SPACE_NOT_FOUND');
    }
    space = foundSpace;
    chain.push(buildSpaceNode(foundSpace));
  } else if (resource.type === 'space') {
    const foundSpace = await Space.findById(resource.id);
    if (!foundSpace) {
      throw new AppError('Space not found', 404, 'SPACE_NOT_FOUND');
    }
    space = foundSpace;
    chain.push(buildSpaceNode(foundSpace));
  } else if (resource.type === 'product') {
    const foundProduct = await Product.findById(resource.id);
    if (!foundProduct) {
      throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    }
    product = foundProduct;
    chain.push(buildProductNode(foundProduct, user));
  } else if (resource.type === 'project') {
    const foundProject = await Project.findById(resource.id);
    if (!foundProject) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }
    project = foundProject;
    chain.push(buildProjectNode(foundProject, user));
  }

  if (space?.productId && !product) {
    const foundProduct = await Product.findById(space.productId);
    if (foundProduct) {
      product = foundProduct;
      chain.push(buildProductNode(foundProduct, user));
    }
  }

  if (product?.projectId && !project) {
    const foundProject = await Project.findById(product.projectId);
    if (foundProject) {
      project = foundProject;
      chain.push(buildProjectNode(foundProject, user));
    }
  }

  return { chain, page, space, product, project };
};

export const evaluatePermission = async (
  user: AuthUser,
  action: PermissionAction,
  resource: ResourceRef,
): Promise<{
  resolution: PermissionResolution;
  page?: HydratedPage;
  space?: HydratedSpace;
  product?: HydratedProduct;
  project?: HydratedProject;
}> => {
  const { chain, page, space, product, project } = await loadHierarchyChain(resource, user);

  if (user.role === 'SUPER_ADMIN') {
    return {
      resolution: {
        allowed: true,
        effectiveRole: 'admin',
        reason: 'SUPER_ADMIN_BYPASS',
      },
      page,
      space,
      product,
      project,
    };
  }

  const subjectConditions = [{ subjectType: 'user', subjectId: String(user.id) }];
  if (user.groupIds && user.groupIds.length > 0) {
    subjectConditions.push({
      subjectType: 'group',
      subjectId: { $in: user.groupIds } as unknown as string,
    });
  }

  const dbGrants = await PermissionGrant.find({
    $or: chain.map((node) => ({ resourceType: node.type, resourceId: node.id })),
    $and: [{ $or: subjectConditions }],
  }).lean();

  const grants: GrantEntry[] = dbGrants.map((g) => ({
    subjectType: g.subjectType,
    subjectId: String(g.subjectId),
    resourceType: g.resourceType,
    resourceId: String(g.resourceId),
    role: normalizeResourceRole(g.role),
    effect: g.effect,
  }));

  const resolution = resolveEffectivePermission({
    user,
    action,
    chain,
    grants,
  });

  return { resolution, page, space, product, project };
};

export const can = async (
  user: AuthUser,
  action: PermissionAction,
  resource: ResourceRef,
): Promise<boolean> => {
  const { resolution } = await evaluatePermission(user, action, resource);
  return resolution.allowed;
};

export const assertCan = async (
  user: AuthUser,
  action: PermissionAction,
  resource: ResourceRef,
): Promise<{
  role: ResourceRole;
  page?: HydratedPage;
  space?: HydratedSpace;
  product?: HydratedProduct;
  project?: HydratedProject;
}> => {
  const { resolution, page, space, product, project } = await evaluatePermission(
    user,
    action,
    resource,
  );

  if (!resolution.allowed || !resolution.effectiveRole) {
    const label = resource.type.toUpperCase();
    throw new AppError(
      `Insufficient ${resource.type} permissions`,
      403,
      `${label}_FORBIDDEN`,
    );
  }

  return {
    role: resolution.effectiveRole,
    page,
    space,
    product,
    project,
  };
};

// Backward-compatible helpers used by existing Space/Page/Comment/Attachment services
export const getSpaceRoleForUser = (space: HydratedSpace, user: AuthUser): ResourceRole | null => {
  if (user.role === 'SUPER_ADMIN') {
    return 'admin';
  }

  if (String(space.createdBy) === user.id) {
    return 'admin';
  }

  const member = space.members.find((entry) => String(entry.user) === user.id);
  return member ? normalizeResourceRole(member.role) : null;
};

export const assertSpaceAccess = async (
  spaceId: string,
  user: AuthUser,
  minimumRole: LegacyRoleInput = 'viewer',
): Promise<{ space: HydratedSpace; role: ResourceRole }> => {
  const { space, role } = await assertCan(user, minimumRole, { type: 'space', id: spaceId });
  if (!space) {
    throw new AppError('Space not found', 404, 'SPACE_NOT_FOUND');
  }
  return { space, role };
};

export const assertPageAccess = async (
  pageId: string,
  user: AuthUser,
  minimumRole: LegacyRoleInput = 'viewer',
): Promise<{ page: HydratedPage; space: HydratedSpace; role: ResourceRole }> => {
  const { page, space, role } = await assertCan(user, minimumRole, { type: 'page', id: pageId });
  if (!page || !space) {
    throw new AppError('Page or space not found', 404, 'PAGE_NOT_FOUND');
  }
  return { page, space, role };
};

export const assertProjectAccess = async (
  projectId: string,
  user: AuthUser,
  minimumRole: LegacyRoleInput = 'viewer',
): Promise<{ project: HydratedProject; role: ResourceRole }> => {
  const { project, role } = await assertCan(user, minimumRole, { type: 'project', id: projectId });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }
  return { project, role };
};

export const assertProductAccess = async (
  productId: string,
  user: AuthUser,
  minimumRole: LegacyRoleInput = 'viewer',
): Promise<{ product: HydratedProduct; project?: HydratedProject; role: ResourceRole }> => {
  const { product, project, role } = await assertCan(user, minimumRole, {
    type: 'product',
    id: productId,
  });
  if (!product) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }
  return { product, project, role };
};

export { hasResourceRoleAtLeast };
