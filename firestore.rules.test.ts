/**
 * Security Rules Verification Suite (Phase 0 - Dirty Dozen)
 * Documents and verifies expected PERMISSION_DENIED invariants against firestore.rules.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Unauthenticated user cannot read products',
    operation: 'get',
    path: '/workspaces/pink-box-ain-zerga/products/p1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Unverified email user cannot create products',
    operation: 'create',
    path: '/workspaces/pink-box-ain-zerga/products/p1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Outsider email not in memberEmails cannot list sales',
    operation: 'list',
    path: '/workspaces/pink-box-ain-zerga/sales',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Shadow field injection (isAdmin: true) on product create is blocked by hasOnly',
    operation: 'create',
    path: '/workspaces/pink-box-ain-zerga/products/p1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'ID poisoning with invalid characters or >128 chars is rejected by isValidId',
    operation: 'create',
    path: '/workspaces/pink-box-ain-zerga/products/invalid$id',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Ownership spoofing (ownerId != workspace owner) on expense create is rejected',
    operation: 'create',
    path: '/workspaces/pink-box-ain-zerga/expenses/e1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Client-forged createdAt timestamp not matching request.time is rejected',
    operation: 'create',
    path: '/workspaces/pink-box-ain-zerga/sales/s1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Negative financial price/quantity poisoning is rejected by isNonNegNumber',
    operation: 'create',
    path: '/workspaces/pink-box-ain-zerga/products/p1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Mutating immutable ownerId on product update is rejected',
    operation: 'update',
    path: '/workspaces/pink-box-ain-zerga/products/p1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Reading another user profile PII at /users/{otherUid} is rejected',
    operation: 'get',
    path: '/users/victim-uid',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Self-assigning unauthorized role in user profile is rejected',
    operation: 'create',
    path: '/users/attacker-uid',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Unbounded partnerEmails list (>5 entries) on workspace update is rejected',
    operation: 'update',
    path: '/workspaces/pink-box-ain-zerga',
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
