import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  resolveEffectivePermission,
  type GrantEntry,
  type HierarchyNode,
  type PermissionAction,
  type PermissionResolution,
} from './permission.service';
import type { GlobalRole } from '../constants/roles';

interface TestCase {
  name: string;
  user: { id: string; role: GlobalRole; groupIds?: string[] };
  action: PermissionAction;
  chain: HierarchyNode[];
  grants: GrantEntry[];
  expectedAllowed: boolean;
  expectedReason: PermissionResolution['reason'];
  expectedRole?: PermissionResolution['effectiveRole'];
}

const fullChain: HierarchyNode[] = [
  { type: 'page', id: 'page-1' },
  { type: 'space', id: 'space-1' },
  { type: 'product', id: 'product-1' },
  { type: 'project', id: 'project-1' },
];

const otherProjectChain: HierarchyNode[] = [
  { type: 'page', id: 'page-2' },
  { type: 'space', id: 'space-2' },
  { type: 'product', id: 'product-2' },
  { type: 'project', id: 'project-2' },
];

const matrix: TestCase[] = [
  {
    name: 'Super Admin bypasses even with no grants',
    user: { id: 'u-super', role: 'SUPER_ADMIN' },
    action: 'admin',
    chain: fullChain,
    grants: [],
    expectedAllowed: true,
    expectedReason: 'SUPER_ADMIN_BYPASS',
    expectedRole: 'admin',
  },
  {
    name: 'Super Admin bypasses explicit user deny at page level',
    user: { id: 'u-super', role: 'SUPER_ADMIN' },
    action: 'edit',
    chain: fullChain,
    grants: [
      {
        subjectType: 'user',
        subjectId: 'u-super',
        resourceType: 'page',
        resourceId: 'page-1',
        role: 'viewer',
        effect: 'deny',
      },
    ],
    expectedAllowed: true,
    expectedReason: 'SUPER_ADMIN_BYPASS',
    expectedRole: 'admin',
  },
  {
    name: 'Inherited allow from Project to Page',
    user: { id: 'u-member', role: 'MEMBER' },
    action: 'edit',
    chain: fullChain,
    grants: [
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'project',
        resourceId: 'project-1',
        role: 'editor',
        effect: 'allow',
      },
    ],
    expectedAllowed: true,
    expectedReason: 'INHERITED_GRANT',
    expectedRole: 'editor',
  },
  {
    name: 'Inherited allow from Space to Page',
    user: { id: 'u-member', role: 'MEMBER' },
    action: 'view',
    chain: fullChain,
    grants: [
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'space',
        resourceId: 'space-1',
        role: 'viewer',
        effect: 'allow',
      },
    ],
    expectedAllowed: true,
    expectedReason: 'INHERITED_GRANT',
    expectedRole: 'viewer',
  },
  {
    name: 'Explicit Page-level deny overrides Space-level allow',
    user: { id: 'u-member', role: 'MEMBER' },
    action: 'view',
    chain: fullChain,
    grants: [
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'space',
        resourceId: 'space-1',
        role: 'editor',
        effect: 'allow',
      },
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'page',
        resourceId: 'page-1',
        role: 'viewer',
        effect: 'deny',
      },
    ],
    expectedAllowed: false,
    expectedReason: 'EXPLICIT_DENY',
    expectedRole: null,
  },
  {
    name: 'Explicit deny overrides allow at the same level (group allow + user deny on Space)',
    user: { id: 'u-member', role: 'MEMBER', groupIds: ['grp-eng'] },
    action: 'edit',
    chain: fullChain,
    grants: [
      {
        subjectType: 'group',
        subjectId: 'grp-eng',
        resourceType: 'space',
        resourceId: 'space-1',
        role: 'editor',
        effect: 'allow',
      },
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'space',
        resourceId: 'space-1',
        role: 'editor',
        effect: 'deny',
      },
    ],
    expectedAllowed: false,
    expectedReason: 'EXPLICIT_DENY',
    expectedRole: null,
  },
  {
    name: 'Per-level override: explicit Page allow overrides ancestor Space deny',
    user: { id: 'u-member', role: 'MEMBER' },
    action: 'edit',
    chain: fullChain,
    grants: [
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'space',
        resourceId: 'space-1',
        role: 'viewer',
        effect: 'deny',
      },
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'page',
        resourceId: 'page-1',
        role: 'editor',
        effect: 'allow',
      },
    ],
    expectedAllowed: true,
    expectedReason: 'EXPLICIT_GRANT',
    expectedRole: 'editor',
  },
  {
    name: 'Group grant allows Member access via groupIds',
    user: { id: 'u-member', role: 'MEMBER', groupIds: ['grp-docs'] },
    action: 'edit',
    chain: fullChain,
    grants: [
      {
        subjectType: 'group',
        subjectId: 'grp-docs',
        resourceType: 'product',
        resourceId: 'product-1',
        role: 'editor',
        effect: 'allow',
      },
    ],
    expectedAllowed: true,
    expectedReason: 'INHERITED_GRANT',
    expectedRole: 'editor',
  },
  {
    name: 'Cross-scope Admin isolation: Admin assigned to Project 1 is denied on Project 2',
    user: { id: 'u-admin-1', role: 'ADMIN' },
    action: 'view',
    chain: otherProjectChain,
    grants: [
      {
        subjectType: 'user',
        subjectId: 'u-admin-1',
        resourceType: 'project',
        resourceId: 'project-1',
        role: 'admin',
        effect: 'allow',
      },
    ],
    expectedAllowed: false,
    expectedReason: 'NO_MATCHING_GRANT',
    expectedRole: null,
  },
  {
    name: 'Member denial: Member with no grants is denied',
    user: { id: 'u-member-2', role: 'MEMBER' },
    action: 'view',
    chain: fullChain,
    grants: [],
    expectedAllowed: false,
    expectedReason: 'NO_MATCHING_GRANT',
    expectedRole: null,
  },
  {
    name: 'Per-level downgrade: Page viewer grant denies edit even if Space has editor grant',
    user: { id: 'u-member', role: 'MEMBER' },
    action: 'edit',
    chain: fullChain,
    grants: [
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'space',
        resourceId: 'space-1',
        role: 'editor',
        effect: 'allow',
      },
      {
        subjectType: 'user',
        subjectId: 'u-member',
        resourceType: 'page',
        resourceId: 'page-1',
        role: 'viewer',
        effect: 'allow',
      },
    ],
    expectedAllowed: false,
    expectedReason: 'INSUFFICIENT_ROLE',
    expectedRole: 'viewer',
  },
];

describe('Layered permission resolver matrix', () => {
  for (const tc of matrix) {
    it(tc.name, () => {
      const result = resolveEffectivePermission({
        user: tc.user,
        action: tc.action,
        chain: tc.chain,
        grants: tc.grants,
      });

      assert.equal(result.allowed, tc.expectedAllowed);
      assert.equal(result.reason, tc.expectedReason);
      if (tc.expectedRole !== undefined) {
        assert.equal(result.effectiveRole, tc.expectedRole);
      }
    });
  }
});
