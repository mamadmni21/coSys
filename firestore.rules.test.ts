/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads).
 * Intended for execution with @firebase/rules-unit-testing against the Firestore Emulator.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_PAYLOADS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Unauthenticated ticket read',
    operation: 'get',
    path: 'workspaces/user-a/tickets/TKT-5001',
    authUid: null,
    emailVerified: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Unverified email write attempt',
    operation: 'create',
    path: 'workspaces/user-a/tickets/TKT-9001',
    authUid: 'user-a',
    emailVerified: false,
    payload: { id: 'TKT-9001', ownerId: 'user-a', status: 'OPEN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Cross-tenant user PII read',
    operation: 'get',
    path: 'users/user-a',
    authUid: 'user-b',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Cross-tenant shipment read',
    operation: 'get',
    path: 'workspaces/user-a/shipments/SHP-1001',
    authUid: 'user-b',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Identity spoofing ownerId on create',
    operation: 'create',
    path: 'workspaces/user-a/tickets/TKT-9002',
    authUid: 'user-a',
    emailVerified: true,
    payload: { id: 'TKT-9002', ownerId: 'user-b', merchant_id: 'merch-ent-01' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Shadow field privilege escalation on user profile',
    operation: 'create',
    path: 'users/user-a',
    authUid: 'user-a',
    emailVerified: true,
    payload: { uid: 'user-a', email: 'a@example.com', displayName: 'A', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Path ID poisoning with invalid characters',
    operation: 'create',
    path: 'workspaces/user-a/tickets/bad$id#slash',
    authUid: 'user-a',
    emailVerified: true,
    payload: { id: 'bad$id#slash', ownerId: 'user-a' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Oversized notes string exceeding 2000 char boundary',
    operation: 'create',
    path: 'workspaces/user-a/tickets/TKT-9003',
    authUid: 'user-a',
    emailVerified: true,
    payload: { id: 'TKT-9003', ownerId: 'user-a', notes: 'x'.repeat(2500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Orphaned ticket referencing missing merchant_id',
    operation: 'create',
    path: 'workspaces/user-a/tickets/TKT-9004',
    authUid: 'user-a',
    emailVerified: true,
    payload: { id: 'TKT-9004', ownerId: 'user-a', merchant_id: 'merch-nonexistent' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Terminal state tamper on RESOLVED ticket',
    operation: 'update',
    path: 'workspaces/user-a/tickets/TKT-5003',
    authUid: 'user-a',
    emailVerified: true,
    payload: { status: 'OPEN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Client-spoofed createdAt timestamp',
    operation: 'create',
    path: 'workspaces/user-a/merchants/merch-ent-99',
    authUid: 'user-a',
    emailVerified: true,
    payload: { id: 'merch-ent-99', ownerId: 'user-a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Unscoped list query without ownerId filter',
    operation: 'list',
    path: 'workspaces/user-a/tickets',
    authUid: 'user-b',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
];
