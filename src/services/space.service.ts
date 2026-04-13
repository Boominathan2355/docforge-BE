import { Comment, Page, PageVersion, Space, User } from '../models';
import type { SpaceRole } from '../constants/roles';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';
import { toSpaceKey } from '../utils/string';
import { assertSpaceAccess } from './permission.service';

interface CreateSpaceInput {
  name: string;
  key?: string;
  description?: string;
}

interface UpdateSpaceInput {
  name?: string;
  description?: string;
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
  if (user.role === 'Admin') {
    return Space.find()
      .sort({ updatedAt: -1 })
      .populate('createdBy', 'name email role')
      .populate('members.user', 'name email role');
  }

  return Space.find({
    $or: [
      { createdBy: user.id },
      { 'members.user': user.id },
    ],
  })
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
    createdBy: user.id,
    members: [
      {
        user: user.id,
        role: 'Admin',
      },
    ],
  });

  return populateSpace(createdSpace._id.toString());
};

export const getSpaceById = async (spaceId: string, user: AuthUser) => {
  await assertSpaceAccess(spaceId, user, 'Viewer');
  return populateSpace(spaceId);
};

export const updateSpace = async (spaceId: string, input: UpdateSpaceInput, user: AuthUser) => {
  const { space } = await assertSpaceAccess(spaceId, user, 'Admin');

  if (input.name !== undefined) {
    space.name = input.name.trim();
  }

  if (input.description !== undefined) {
    space.description = input.description.trim();
  }

  await space.save();
  return populateSpace(spaceId);
};

export const deleteSpace = async (spaceId: string, user: AuthUser): Promise<void> => {
  const { space } = await assertSpaceAccess(spaceId, user, 'Admin');

  await Comment.deleteMany({ space: space._id });
  await PageVersion.deleteMany({ space: space._id });
  await Page.deleteMany({ space: space._id });
  await Space.deleteOne({ _id: space._id });
};

export const upsertSpaceMember = async (
  spaceId: string,
  input: UpsertSpaceMemberInput,
  user: AuthUser,
) => {
  const { space } = await assertSpaceAccess(spaceId, user, 'Admin');

  const memberUser = await User.findById(input.userId);
  if (!memberUser) {
    throw new AppError('Member user not found', 404, 'SPACE_MEMBER_NOT_FOUND');
  }

  const memberIndex = space.members.findIndex((entry) => String(entry.user) === input.userId);
  if (memberIndex >= 0) {
    space.members[memberIndex].role = input.role;
  } else {
    space.members.push({
      user: memberUser._id,
      role: input.role,
    });
  }

  await space.save();
  return populateSpace(spaceId);
};

export const removeSpaceMember = async (
  spaceId: string,
  memberId: string,
  user: AuthUser,
): Promise<void> => {
  const { space } = await assertSpaceAccess(spaceId, user, 'Admin');

  if (String(space.createdBy) === memberId) {
    throw new AppError('Cannot remove the space owner', 400, 'SPACE_OWNER_REMOVE_FORBIDDEN');
  }

  const existingIndex = space.members.findIndex((entry) => String(entry.user) === memberId);
  if (existingIndex < 0) {
    throw new AppError('Member not found in this space', 404, 'SPACE_MEMBER_NOT_FOUND');
  }

  space.members.splice(existingIndex, 1);
  await space.save();
};
