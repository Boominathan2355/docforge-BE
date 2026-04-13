import type { HydratedDocument } from 'mongoose';
import type { SpaceRole } from '../constants/roles';
import { hasRoleAtLeast } from '../constants/roles';
import { Page, Space } from '../models';
import type { PageDocument } from '../models/Page';
import type { SpaceDocument } from '../models/Space';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/appError';

export type HydratedSpace = HydratedDocument<SpaceDocument>;
export type HydratedPage = HydratedDocument<PageDocument>;

export const getSpaceRoleForUser = (space: HydratedSpace, user: AuthUser): SpaceRole | null => {
  if (user.role === 'Admin') {
    return 'Admin';
  }

  if (String(space.createdBy) === user.id) {
    return 'Admin';
  }

  const member = space.members.find((entry) => String(entry.user) === user.id);
  return member?.role ?? null;
};

export const assertSpaceAccess = async (
  spaceId: string,
  user: AuthUser,
  minimumRole: SpaceRole = 'Viewer',
): Promise<{ space: HydratedSpace; role: SpaceRole }> => {
  const space = await Space.findById(spaceId);
  if (!space) {
    throw new AppError('Space not found', 404, 'SPACE_NOT_FOUND');
  }

  const role = getSpaceRoleForUser(space, user);
  if (!role) {
    throw new AppError('You are not a member of this space', 403, 'SPACE_FORBIDDEN');
  }

  if (!hasRoleAtLeast(role, minimumRole)) {
    throw new AppError('Insufficient space permissions', 403, 'SPACE_ROLE_FORBIDDEN');
  }

  return { space, role };
};

export const assertPageAccess = async (
  pageId: string,
  user: AuthUser,
  minimumRole: SpaceRole = 'Viewer',
): Promise<{ page: HydratedPage; space: HydratedSpace; role: SpaceRole }> => {
  const page = await Page.findById(pageId);
  if (!page) {
    throw new AppError('Page not found', 404, 'PAGE_NOT_FOUND');
  }

  const { space, role } = await assertSpaceAccess(String(page.space), user, minimumRole);
  return { page, space, role };
};
