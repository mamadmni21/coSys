# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Strict Tenant Ownership**: Every workspace (`/workspaces/{workspaceId}`) and all subcollections (`merchants`, `inventory`, `shipments`, `tickets`, `resolutionTrends`) belong exclusively to `ownerId == request.auth.uid`.
2. **PII Isolation**: User profiles (`/users/{userId}`) store `email` and `displayName` and are readable/writable only by `request.auth.uid == userId`. No blanket `isSignedIn()` read exists.
3. **Verified Identity for Mutations**: All writes (`create`, `update`, `delete`) mandate `request.auth.token.email_verified == true`.
4. **Master Gate & Relational Integrity**: All subcollection `get`, `create`, `update`, `delete` operations verify parent workspace ownership via `get(/databases/$(database)/documents/workspaces/$(workspaceId)).data.ownerId == request.auth.uid`. Creating a `Shipment` requires the referenced `merchant_id` and `sku` to exist in the same workspace; creating a `Ticket` requires the referenced `merchant_id` to exist in the same workspace.
5. **Terminal State Locking**: Once a `Ticket` reaches `status == 'RESOLVED'`, subsequent client `update` mutations are denied (immutable historical resolution record).
6. **Temporal Integrity & Immortality**: `createdAt` must equal `request.time` on create and remain unchanged on update; `updatedAt` must equal `request.time` on create and update; `ownerId` and `id` remain immutable after creation.
7. **Query Enforcer**: `allow list` on every subcollection explicitly checks `resource.data.ownerId == request.auth.uid` without `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: Read or write `/workspaces/ws-1/tickets/TKT-5001` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/workspaces/{uid}/tickets/TKT-9001` -> `PERMISSION_DENIED`.
3. **Cross-Tenant PII Read**: User B (`uid-b`) reads `/users/uid-a` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Workspace Access**: User B (`uid-b`) reads or writes `/workspaces/uid-a/shipments/SHP-1001` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User A sets `ownerId: "uid-b"` in incoming `Ticket` payload -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: User A includes `"isAdmin": true` or `"role": "superadmin"` on `/users/{uid}` or `Ticket` -> `PERMISSION_DENIED` (blocked by `keys().hasOnly(...)`).
7. **Path ID Poisoning**: User A attempts write to `/workspaces/{uid}/tickets/invalid$id!with#badchars` -> `PERMISSION_DENIED` (blocked by `isValidId`).
8. **Denial-of-Wallet Oversized String**: User A sends `notes` with 5,000 characters (exceeds `maxLength: 2000`) -> `PERMISSION_DENIED`.
9. **Orphaned Ticket Creation**: User A creates a `Ticket` referencing non-existent `merchant_id: "merch-ghost"` -> `PERMISSION_DENIED` (blocked by `exists()`).
10. **Terminal State Bypass**: User A attempts to reopen or modify a `Ticket` whose `existing().status == 'RESOLVED'` -> `PERMISSION_DENIED`.
11. **Temporal Timestamp Spoofing**: User A supplies a backdated `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`.
12. **Unscoped List Scraping**: User A runs `collectionGroup` or unscoped `list` query without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
