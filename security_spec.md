# Pink Box Ain Zerga — Security Specification (Phase 0)

## 1. Data Invariants
1. **Authenticated & Verified Access Only**: Unauthenticated or unverified requests (`request.auth == null` or `email_verified != true`) cannot read or write any workspace, user profile, product, sale, purchase, expense, rental, employee, or partner ledger document.
2. **Strict Workspace Ownership & Partner Membership**: Only the workspace `ownerId` (or bootstrapped owner `abdarhim663@gmail.com`) and explicitly listed verified `partnerEmails` / `memberUids` (bounded to max 5) can access a workspace and its subcollections.
3. **Anti-Shadow-Field & Size Enforcement**: Every create and update operation validates exact allowed keys (`hasAll` + `hasOnly` / `affectedKeys().hasOnly`), strict primitive types, numeric bounds, and string `.size()` limits.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` are immutable once created. `createdAt == request.time` on create and `updatedAt == request.time` on update.
5. **PII Isolation**: User profiles (`/users/{userId}`) are readable/writable only by `request.auth.uid == userId`. Customer phone numbers and employee salaries live exclusively inside `/workspaces/{workspaceId}` subcollections guarded by workspace membership.
6. **Zero `get()` in `allow list`**: Every `allow list` rule evaluates `resource.data.ownerId == request.auth.uid || request.auth.token.email in resource.data.memberEmails` directly without incurring `get()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Product Read**: `GET /workspaces/pink-box-ain-zerga/products` with `auth = null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `CREATE /workspaces/pink-box-ain-zerga/products/p1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant List Scraping**: `LIST /workspaces/pink-box-ain-zerga/sales` as verified outsider `attacker@example.com` not in `memberEmails` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: `CREATE /workspaces/pink-box-ain-zerga/products/p1` with valid fields + `isAdmin: true` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: `CREATE /workspaces/pink-box-ain-zerga/products/../../evil` or 200-char ID -> `PERMISSION_DENIED`.
6. **Ownership Spoofing**: `CREATE /workspaces/pink-box-ain-zerga/expenses/e1` with `ownerId: "victim-uid"` when caller is `attacker-uid` (not a member) -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: `CREATE /workspaces/pink-box-ain-zerga/sales/s1` with client-supplied `createdAt: "2020-01-01"` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Negative Financial Poisoning**: `CREATE /workspaces/pink-box-ain-zerga/products/p1` with `purchasePrice: -500` or `quantityRemaining: -10` -> `PERMISSION_DENIED`.
9. **Immutable Owner Tampering**: `UPDATE /workspaces/pink-box-ain-zerga/products/p1` changing `ownerId` -> `PERMISSION_DENIED`.
10. **PII Leak on `/users/{otherUid}`**: `GET /users/victim-uid` by another signed-in user -> `PERMISSION_DENIED`.
11. **Role Escalation in User Profile**: `CREATE /users/u1` with `role: "superadmin"` (not in `['owner', 'partner']`) -> `PERMISSION_DENIED`.
12. **Unbounded Array Flood**: `UPDATE /workspaces/pink-box-ain-zerga` with `partnerEmails` of size 10 -> `PERMISSION_DENIED`.
