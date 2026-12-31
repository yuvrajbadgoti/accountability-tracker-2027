# Security Specification — Cadence

## 1. Data Invariants
1. **Strict Owner Isolation**: Every document lives under `/users/{userId}` and carries an immutable `ownerId` matching both the `{userId}` path segment and `request.auth.uid`.
2. **Verified Email Writes**: All creates, updates, and deletes require `request.auth != null && request.auth.token.email_verified == true`.
3. **No Cross-User Listing or PII Leakage**: `/users` cannot be listed. `/users/{userId}` (which may hold `email`) is readable only by its owner (`request.auth.uid == userId`). All subcollection `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid`.
4. **Parent Existence (Master Gate)**: Creating a `dailyLog`, `sundayLog`, or `topic` requires `exists(/databases/$(database)/documents/users/$(userId))` so no orphaned records can exist.
5. **Bounded Arrays & Static Allowlists**:
   - `DailyLog.completedIds` size `<= 6`, elements restricted to the 6 valid daily commitment IDs, and `completedCount == completedIds.size()`.
   - `SundayLog.completedIds` size `<= 9`, elements restricted to the 9 valid Sunday commitment IDs, and `completedCount == completedIds.size()`.
   - `DailyLog.linkedinCount` is an integer between `0` and `5`.
6. **Immutable Ownership & Timestamps**: `ownerId`, `createdAt`, `dateKey` (on `DailyLog`), and `weekKey` (on `SundayLog`) cannot change on update. `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
7. **Strict Key Allowlists**: Create requires exact `hasAll` + `hasOnly` matching the blueprint. Updates use action-based `affectedKeys().hasOnly(...)` branches and always invoke `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user read**: Authenticated user `bob` tries `get /users/alice/dailyLogs/2026-12-31`.
2. **Owner spoofing on create**: `alice` creates `/users/alice/dailyLogs/2026-12-31` with `ownerId: "bob"`.
3. **Shadow field on create**: `alice` creates `/users/alice/dailyLogs/2026-12-31` with extra field `isAdmin: true`.
4. **Shadow field on update**: `alice` updates `/users/alice/topics/t1` with extra field `verified: true`.
5. **Unverified email write**: User with `email_verified: false` tries to create `/users/alice`.
6. **ID poisoning**: `alice` creates `/users/alice/topics/<150-char string>` or `/users/alice/dailyLogs/not-a-date`.
7. **Array allowlist violation**: `alice` writes `completedIds: ["read-book", "injected-task"]` to `dailyLogs`.
8. **Count desync**: `alice` writes `completedIds: ["read-book"]` with `completedCount: 6`.
9. **Value poisoning (LinkedIn range)**: `alice` writes `linkedinCount: 99` or `linkedinCount: "five"`.
10. **Oversized string DoW**: `alice` writes a 1200-char `readBookNote` (limit 500) or 300-char `topic.title` (limit 140).
11. **Timestamp spoofing / immutability breach**: `alice` updates `dailyLogs` changing `createdAt` or passing a client timestamp instead of `request.time`.
12. **Blanket user list / orphan write**: `alice` attempts `list /users`, or creates `/users/alice/topics/t1` before `/users/alice` exists.
