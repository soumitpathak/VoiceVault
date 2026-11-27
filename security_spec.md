# VoiceVault Bharat — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and its subcollections (`dictionary`, `snippets`, `logs`) belongs exclusively to `userId` (`request.auth.uid == userId`). No authenticated user may read, list, create, update, or delete another user's profile, dictionary terms, snippets, or voice logs.
2. **Verified Identity**: All read and write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate**: Every subcollection document (`dictionary`, `snippets`, `logs`) requires the parent `/users/{userId}` document to exist on single-document writes (`create`, `update`, `delete`) and `get`, and validates `ownerId == userId == request.auth.uid`.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on updates. `updatedAt` must equal `request.time` on creation and updates.
5. **Volumetric & Structural Guards**: Every string has strict `minLength`/`maxLength` checks matching `firebase-blueprint.json`; `aliases` array is strictly bounded (`1 <= size <= 15`) with first-element string validation; `fields` map allows only mode-appropriate clinical or field-ops keys with bounded string lengths; document IDs must match `^[a-zA-Z0-9_\-]+$` (max 128 chars).
6. **Zero PII Exposure**: User profile documents omit email/phone/address fields entirely and disallow blanket `list` queries on `/users`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get` on `/users/userA`.
2. **Blanket User List**: Any authenticated user attempts `list` on `/users`.
3. **Unverified Email Spoof**: Request with `email_verified: false` attempts `create` on `/users/userA`.
4. **Shadow Field Injection on Create**: Creating `/users/userA` with extra ghost field `{ "isAdmin": true }`.
5. **Identity Spoofing on Subcollection Create**: User A creates `/users/userA/logs/log1` with `{ "ownerId": "userB" }`.
6. **Orphaned Subcollection Write**: User A creates `/users/userA/dictionary/term1` when `/users/userA` does not exist.
7. **ID Poisoning**: Creating `/users/userA/dictionary/<200-char-invalid-id!@#>` with disallowed characters/length.
8. **Backdated Timestamp Forge**: Creating `/users/userA/logs/log1` with client-provided `createdAt` instead of `request.time`.
9. **Immutable Field Tampering**: Updating `/users/userA/dictionary/term1` to alter `createdAt` or `ownerId`.
10. **Unbounded Array / Wrong Element Type**: Creating `/users/userA/dictionary/term1` with `aliases: [12345]` or 20 aliases (> 15).
11. **Value Poisoning on Update**: Updating `/users/userA` with `preferredMode: "haxor"` or `displayName` exceeding 100 chars.
12. **Ghost Field in VoiceLog `fields` Map**: Creating `/users/userA/logs/log1` with unexpected key `fields: { "secretBackdoor": "x" }`.
