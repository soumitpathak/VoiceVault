/**
 * Phase 0 Security TDD Test Specification for VoiceVault Bharat Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface AdversarialPayloadCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  blockingRule: string;
}

export const DIRTY_DOZEN_CASES: AdversarialPayloadCase[] = [
  {
    id: 1,
    name: 'Cross-User Profile Read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'isOwner(userId)',
  },
  {
    id: 2,
    name: 'Blanket User List',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'allow list: if false',
  },
  {
    id: 3,
    name: 'Unverified Email Spoof',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: { uid: 'userA', displayName: 'Spoofed' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', displayName: 'Dr. Rao', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'data.keys().hasOnly(...)',
  },
  {
    id: 5,
    name: 'Identity Spoofing on Subcollection Create',
    operation: 'create',
    path: '/users/userA/logs/log1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', mode: 'clinic' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'data.ownerId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Orphaned Subcollection Write',
    operation: 'create',
    path: '/users/userA/dictionary/term1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', canonical: 'Fever' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'parentUserExists(userId)',
  },
  {
    id: 7,
    name: 'ID Poisoning with Disallowed Characters',
    operation: 'create',
    path: '/users/userA/dictionary/invalid$id!with@spaces',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', canonical: 'Fever' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'isValidId(termId)',
  },
  {
    id: 8,
    name: 'Backdated Timestamp Forge',
    operation: 'create',
    path: '/users/userA/logs/log1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'incoming().createdAt == request.time',
  },
  {
    id: 9,
    name: 'Immutable Field Tampering on Update',
    operation: 'update',
    path: '/users/userA/dictionary/term1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'affectedKeys().hasOnly(...) && incoming().createdAt == existing().createdAt',
  },
  {
    id: 10,
    name: 'Unbounded Array / Wrong Element Type',
    operation: 'create',
    path: '/users/userA/dictionary/term1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', aliases: [12345] },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'data.aliases.size() <= 15 && data.aliases[0] is string',
  },
  {
    id: 11,
    name: 'Value Poisoning on Profile Update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { preferredMode: 'invalid_mode' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'isValidUserProfile(incoming(), userId)',
  },
  {
    id: 12,
    name: 'Ghost Field in VoiceLog fields Map',
    operation: 'create',
    path: '/users/userA/logs/log1',
    auth: { uid: 'userA', email_verified: true },
    payload: { mode: 'clinic', fields: { secretBackdoor: 'x' } },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingRule: 'isValidClinicFields(data.fields)',
  },
];
