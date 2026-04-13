import type { GlobalRole, SpaceRole } from '../constants/roles';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: GlobalRole;
}

export interface SpaceAccessContext {
  spaceId: string;
  role: SpaceRole;
}
