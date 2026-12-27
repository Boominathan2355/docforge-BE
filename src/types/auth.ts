import type { GlobalRole, SpaceRole } from '../constants/roles';

export interface AuthUser {
  id: string;
  username?: string;
  name: string;
  email?: string;
  role: GlobalRole;
  groupIds?: string[];
  isActive?: boolean;
}

export interface SpaceAccessContext {
  spaceId: string;
  role: SpaceRole;
}
