export const GLOBAL_ROLES = ['Admin', 'Editor', 'Viewer'] as const;
export const SPACE_ROLES = ['Admin', 'Editor', 'Viewer'] as const;

export type GlobalRole = (typeof GLOBAL_ROLES)[number];
export type SpaceRole = (typeof SPACE_ROLES)[number];

const ROLE_PRIORITY: Record<GlobalRole | SpaceRole, number> = {
  Admin: 3,
  Editor: 2,
  Viewer: 1,
};

export const hasRoleAtLeast = (
  currentRole: GlobalRole | SpaceRole,
  minimumRole: GlobalRole | SpaceRole,
): boolean => {
  return ROLE_PRIORITY[currentRole] >= ROLE_PRIORITY[minimumRole];
};
