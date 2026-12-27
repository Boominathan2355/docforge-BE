import { Comment, Page, PageVersion, PermissionGrant, Product, Project, Space, User } from '../models';
import { normalizeResourceRole, type SpaceRole } from '../constants/roles';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';
import { toSpaceKey } from '../utils/string';
import { recordAuditLog } from './audit.service';
import { assertSpaceAccess } from './permission.service';

interface CreateSpaceInput {
  name: string;
  key?: string;
  description?: string;
  productId?: string | null;
  isCompanyDoc?: boolean;
}

interface UpdateSpaceInput {
  name?: string;
  description?: string;
  productId?: string | null;
  isCompanyDoc?: boolean;
}

interface UpsertSpaceMemberInput {
  userId: string;
  role: SpaceRole;
}

const ensureUniqueSpaceKey = async (baseKey: string): Promise<string> => {
  let key = baseKey;
  let suffix = 1;

  while (await Space.exists({ key })) {
    const suffixText = String(suffix);
    const trimmedBase = baseKey.slice(0, Math.max(1, 20 - suffixText.length));
    key = `${trimmedBase}${suffixText}`;
    suffix += 1;

    if (suffix > 1000) {
      throw new AppError('Unable to generate a unique space key', 500, 'SPACE_KEY_GENERATION_FAILED');
    }
  }

  return key;
};

const populateSpace = async (spaceId: string) => {
  const space = await Space.findById(spaceId)
    .populate('createdBy', 'name email role')
    .populate('members.user', 'name email role');

  if (!space) {
    throw new AppError('Space not found', 404, 'SPACE_NOT_FOUND');
  }

  return space;
};

export const listSpaces = async (user: AuthUser) => {
  if (user.role === 'SUPER_ADMIN') {
    return Space.find()
      .sort({ updatedAt: -1 })
      .populate('createdBy', 'name email role')
      .populate('members.user', 'name email role');
  }

  const subjectOr = [{ subjectType: 'user', subjectId: user.id }];
  if (user.groupIds && user.groupIds.length > 0) {
    subjectOr.push({ subjectType: 'group', subjectId: { $in: user.groupIds } as unknown as string });
  }

  const grantedSpaces = await PermissionGrant.find({
    resourceType: 'space',
    effect: 'allow',
    $or: subjectOr,
  }).distinct('resourceId');

  const conditions: Record<string, unknown>[] = [
    { createdBy: user.id },
    { 'members.user': user.id },
    { _id: { $in: grantedSpaces } },
  ];

  if (user.role === 'ADMIN') {
    const assignedProjects = await Project.find({
      $or: [{ ownerId: user.id }, { memberIds: user.id }],
    }).distinct('_id');

    const assignedProducts = await Product.find({
      $or: [{ ownerId: user.id }, { projectId: { $in: assignedProjects } }],
    }).distinct('_id');

    if (assignedProducts.length > 0) {
      conditions.push({ productId: { $in: assignedProducts } });
    }
  }

  return Space.find({ $or: conditions })
    .sort({ updatedAt: -1 })
    .populate('createdBy', 'name email role')
    .populate('members.user', 'name email role');
};

export const createSpace = async (input: CreateSpaceInput, user: AuthUser) => {
  const baseKey = toSpaceKey(input.key ?? input.name);
  const key = await ensureUniqueSpaceKey(baseKey);

  const createdSpace = await Space.create({
    name: input.name.trim(),
    key,
    description: input.description?.trim() ?? '',
    productId: input.productId ?? null,
    isCompanyDoc: input.isCompanyDoc ?? false,
    createdBy: user.id,
    members: [
      {
        user: user.id,
        role: 'admin',
      },
    ],
  });

  return populateSpace(createdSpace._id.toString());
};

export const getSpaceById = async (spaceId: string, user: AuthUser) => {
  await assertSpaceAccess(spaceId, user, 'viewer');
  return populateSpace(spaceId);
};

export const updateSpace = async (spaceId: string, input: UpdateSpaceInput, user: AuthUser) => {
  const { space } = await assertSpaceAccess(spaceId, user, 'admin');

  if (input.name !== undefined) {
    space.name = input.name.trim();
  }

  if (input.description !== undefined) {
    space.description = input.description.trim();
  }

  if (input.productId !== undefined) {
    space.productId = input.productId as unknown as typeof space.productId;
  }

  if (input.isCompanyDoc !== undefined) {
    space.isCompanyDoc = input.isCompanyDoc;
  }

  await space.save();
  return populateSpace(spaceId);
};

export const deleteSpace = async (spaceId: string, user: AuthUser): Promise<void> => {
  const { space } = await assertSpaceAccess(spaceId, user, 'admin');

  await Comment.deleteMany({ space: space._id });
  await PageVersion.deleteMany({ space: space._id });
  await Page.deleteMany({ space: space._id });
  await PermissionGrant.deleteMany({ resourceType: 'space', resourceId: space._id });
  await Space.deleteOne({ _id: space._id });
};

export const upsertSpaceMember = async (
  spaceId: string,
  input: UpsertSpaceMemberInput,
  user: AuthUser,
) => {
  const { space } = await assertSpaceAccess(spaceId, user, 'admin');

  const memberUser = await User.findById(input.userId);
  if (!memberUser) {
    throw new AppError('Member user not found', 404, 'SPACE_MEMBER_NOT_FOUND');
  }

  const normalizedRole = normalizeResourceRole(input.role);
  const memberIndex = space.members.findIndex((entry) => String(entry.user) === input.userId);
  const previousRole = memberIndex >= 0 ? space.members[memberIndex].role : null;

  if (memberIndex >= 0) {
    space.members[memberIndex].role = normalizedRole;
  } else {
    space.members.push({
      user: memberUser._id,
      role: normalizedRole,
    });
  }

  await space.save();

  await recordAuditLog({
    actorId: user.id,
    action: 'permission.grant',
    resourceType: 'space',
    resourceId: spaceId,
    before: previousRole ? { userId: input.userId, role: previousRole } : null,
    after: { userId: input.userId, role: normalizedRole },
  });

  return populateSpace(spaceId);
};

export const removeSpaceMember = async (
  spaceId: string,
  memberId: string,
  user: AuthUser,
): Promise<void> => {
  const { space } = await assertSpaceAccess(spaceId, user, 'admin');

  if (String(space.createdBy) === memberId) {
    throw new AppError('Cannot remove the space owner', 400, 'SPACE_OWNER_REMOVE_FORBIDDEN');
  }

  const existingIndex = space.members.findIndex((entry) => String(entry.user) === memberId);
  if (existingIndex < 0) {
    throw new AppError('Member not found in this space', 404, 'SPACE_MEMBER_NOT_FOUND');
  }

  const previousRole = space.members[existingIndex].role;
  space.members.splice(existingIndex, 1);
  await space.save();

  await recordAuditLog({
    actorId: user.id,
    action: 'permission.revoke',
    resourceType: 'space',
    resourceId: spaceId,
    before: { userId: memberId, role: previousRole },
    after: null,
  });
};
