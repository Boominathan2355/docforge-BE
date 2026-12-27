export const GLOBAL_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MEMBER'] as const;
export const RESOURCE_ROLES = ['viewer', 'editor', 'admin'] as const;
export const SPACE_ROLES = RESOURCE_ROLES;

export const GLOBAL_ROLE = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
} as const;

export const RESOURCE_ROLE = {
  VIEWER: 'viewer',
  EDITOR: 'editor',
  ADMIN: 'admin',
} as const;

export type GlobalRole = (typeof GLOBAL_ROLES)[number];
export type ResourceRole = (typeof RESOURCE_ROLES)[number];
export type SpaceRole = ResourceRole;

export type LegacyRoleInput = ResourceRole | 'Viewer' | 'Editor' | 'Admin' | 'VIEWER' | 'EDITOR' | 'ADMIN';

const GLOBAL_ROLE_PRIORITY: Record<GlobalRole, number> = {
  SUPER_ADMIN: 3,
  ADMIN: 2,
  MEMBER: 1,
};

const RESOURCE_ROLE_PRIORITY: Record<ResourceRole, number> = {
  admin: 3,
  editor: 2,
  viewer: 1,
};

export const normalizeResourceRole = (role: LegacyRoleInput): ResourceRole => {
  const lower = role.toLowerCase();
  if (lower === 'admin' || lower === 'editor' || lower === 'viewer') {
    return lower;
  }
  return 'viewer';
};

export const hasGlobalRoleAtLeast = (
  currentRole: GlobalRole,
  minimumRole: GlobalRole,
): boolean => {
  return GLOBAL_ROLE_PRIORITY[currentRole] >= GLOBAL_ROLE_PRIORITY[minimumRole];
};

export const hasResourceRoleAtLeast = (
  currentRole: LegacyRoleInput,
  minimumRole: LegacyRoleInput,
): boolean => {
  const normalizedCurrent = normalizeResourceRole(currentRole);
  const normalizedMinimum = normalizeResourceRole(minimumRole);
  return RESOURCE_ROLE_PRIORITY[normalizedCurrent] >= RESOURCE_ROLE_PRIORITY[normalizedMinimum];
};

export const hasRoleAtLeast = (
  currentRole: GlobalRole | LegacyRoleInput,
  minimumRole: GlobalRole | LegacyRoleInput,
): boolean => {
  if (
    (GLOBAL_ROLES as readonly string[]).includes(currentRole) &&
    (GLOBAL_ROLES as readonly string[]).includes(minimumRole)
  ) {
    return hasGlobalRoleAtLeast(currentRole as GlobalRole, minimumRole as GlobalRole);
  }

  return hasResourceRoleAtLeast(currentRole as LegacyRoleInput, minimumRole as LegacyRoleInput);
};
