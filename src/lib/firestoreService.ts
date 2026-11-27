import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_DICTIONARY_TERMS, DEFAULT_SNIPPETS } from '../data/seedData';
import {
  ClinicFields,
  DictionaryCategory,
  DictionaryTerm,
  FieldOpsFields,
  StructuredFields,
  StructuringEngine,
  TeamSnippet,
  UserProfile,
  VoiceLog,
  WorkspaceMode,
} from '../types/voicevault';
import { db, handleFirestoreError, OperationType } from './firebase';

function sanitizeText(value: string, maxLen: number, fallback = ''): string {
  const cleaned = value.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toDate(val: unknown): Date | null {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

export async function ensureUserProfileAndSeed(
  user: User,
  initialSelection?: { mode: WorkspaceMode; role: string } | null
): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let needsSeed = false;

  if (!snap.exists()) {
    const safeName = sanitizeText(
      user.displayName || user.email?.split('@')[0] || 'Team Member',
      100,
      'Team Member'
    );
    const startMode: WorkspaceMode = initialSelection?.mode ?? 'clinic';
    const startRole = sanitizeText(
      initialSelection?.role || (startMode === 'clinic' ? 'Doctor' : 'Shift Supervisor'),
      60,
      startMode === 'clinic' ? 'Doctor' : 'Shift Supervisor'
    );

    try {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: safeName,
        preferredMode: startMode,
        preferredRole: startRole,
        seededDefaults: false,
        totalWordsLogged: 0,
        totalLogsCount: 0,
        totalMatchedTerms: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      needsSeed = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else {
    const data = snap.data();
    if (!data?.seededDefaults) {
      needsSeed = true;
    }
    if (initialSelection) {
      try {
        await updateDoc(userRef, {
          preferredMode: initialSelection.mode,
          preferredRole: sanitizeText(initialSelection.role, 60, 'Doctor'),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }
  }

  if (needsSeed) {
    const batch = writeBatch(db);
    for (const term of DEFAULT_DICTIONARY_TERMS) {
      const termRef = doc(db, 'users', user.uid, 'dictionary', term.id);
      batch.set(termRef, {
        ownerId: user.uid,
        canonical: sanitizeText(term.canonical, 120, 'Term'),
        category: term.category,
        mode: term.mode,
        aliases: term.aliases.slice(0, 15).map((a) => sanitizeText(a, 80, a)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const snippet of DEFAULT_SNIPPETS) {
      const snippetRef = doc(db, 'users', user.uid, 'snippets', snippet.id);
      batch.set(snippetRef, {
        ownerId: user.uid,
        trigger: sanitizeText(snippet.trigger, 100, 'trigger'),
        expansion: sanitizeText(snippet.expansion, 800, 'expansion'),
        mode: snippet.mode,
        category: sanitizeText(snippet.category, 60, 'General'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      await updateDoc(userRef, {
        seededDefaults: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${userPath}/seed`);
    }
  }
}

export async function restoreDefaultDictionaryAndSnippets(
  uid: string,
  existingTermIds: Set<string>,
  existingSnippetIds: Set<string>
): Promise<number> {
  const batch = writeBatch(db);
  let restoredCount = 0;

  for (const term of DEFAULT_DICTIONARY_TERMS) {
    if (existingTermIds.has(term.id)) continue;
    const termRef = doc(db, 'users', uid, 'dictionary', term.id);
    batch.set(termRef, {
      ownerId: uid,
      canonical: sanitizeText(term.canonical, 120, 'Term'),
      category: term.category,
      mode: term.mode,
      aliases: term.aliases.slice(0, 15).map((a) => sanitizeText(a, 80, a)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    restoredCount++;
  }
  for (const snippet of DEFAULT_SNIPPETS) {
    if (existingSnippetIds.has(snippet.id)) continue;
    const snippetRef = doc(db, 'users', uid, 'snippets', snippet.id);
    batch.set(snippetRef, {
      ownerId: uid,
      trigger: sanitizeText(snippet.trigger, 100, 'trigger'),
      expansion: sanitizeText(snippet.expansion, 800, 'expansion'),
      mode: snippet.mode,
      category: sanitizeText(snippet.category, 60, 'General'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    restoredCount++;
  }

  if (restoredCount === 0) return 0;

  try {
    await batch.commit();
    return restoredCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/restore-defaults`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: { preferredMode?: WorkspaceMode; preferredRole?: string; displayName?: string }
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.preferredMode) payload.preferredMode = updates.preferredMode;
  if (updates.preferredRole) payload.preferredRole = sanitizeText(updates.preferredRole, 60, 'Doctor');
  if (updates.displayName) payload.displayName = sanitizeText(updates.displayName, 100, 'Team Member');

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const d = snapshot.data();
      onData({
        uid: String(d.uid || uid),
        displayName: String(d.displayName || 'Team Member'),
        preferredMode: d.preferredMode === 'field' ? 'field' : 'clinic',
        preferredRole: String(d.preferredRole || 'Doctor'),
        seededDefaults: Boolean(d.seededDefaults),
        totalWordsLogged: Number(d.totalWordsLogged || 0),
        totalLogsCount: Number(d.totalLogsCount || 0),
        totalMatchedTerms: Number(d.totalMatchedTerms || 0),
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeDictionary(
  uid: string,
  onData: (terms: DictionaryTerm[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/dictionary`;
  const q = query(collection(db, 'users', uid, 'dictionary'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DictionaryTerm[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId),
          canonical: String(d.canonical),
          category: d.category as DictionaryCategory,
          mode: d.mode === 'field' ? 'field' : 'clinic',
          aliases: Array.isArray(d.aliases) ? d.aliases.map(String) : [],
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        };
      });
      items.sort((a, b) => a.canonical.localeCompare(b.canonical));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeSnippets(
  uid: string,
  onData: (snippets: TeamSnippet[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/snippets`;
  const q = query(collection(db, 'users', uid, 'snippets'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TeamSnippet[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId),
          trigger: String(d.trigger),
          expansion: String(d.expansion),
          mode: d.mode === 'field' ? 'field' : 'clinic',
          category: String(d.category || 'Protocol'),
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        };
      });
      items.sort((a, b) => a.trigger.localeCompare(b.trigger));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeLogs(
  uid: string,
  onData: (logs: VoiceLog[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/logs`;
  const q = query(collection(db, 'users', uid, 'logs'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: VoiceLog[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId),
          mode: d.mode === 'field' ? 'field' : 'clinic',
          role: String(d.role || ''),
          recordRef: typeof d.recordRef === 'string' ? d.recordRef : '',
          rawTranscript: String(d.rawTranscript || ''),
          normalizedTranscript: String(d.normalizedTranscript || ''),
          matchedTermsCount: Number(d.matchedTermsCount || 0),
          wordCount: Number(d.wordCount || 0),
          engine: d.engine === 'gemini' ? 'gemini' : 'local',
          fields: d.fields as StructuredFields,
          summaryText: String(d.summaryText || ''),
          createdAt: toDate(d.createdAt),
        };
      });
      items.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function addDictionaryTerm(
  uid: string,
  input: {
    canonical: string;
    category: DictionaryCategory;
    mode: WorkspaceMode;
    aliases: string[];
  }
): Promise<string> {
  const termId = makeDocId('term');
  const path = `users/${uid}/dictionary/${termId}`;
  const cleanAliases = input.aliases
    .map((a) => sanitizeText(a, 80))
    .filter(Boolean)
    .slice(0, 15);

  if (cleanAliases.length === 0) {
    throw new Error('At least one spoken alias is required.');
  }

  try {
    await setDoc(doc(db, 'users', uid, 'dictionary', termId), {
      ownerId: uid,
      canonical: sanitizeText(input.canonical, 120, 'Term'),
      category: input.category,
      mode: input.mode,
      aliases: cleanAliases,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return termId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDictionaryTerm(
  uid: string,
  termId: string,
  input: {
    canonical: string;
    category: DictionaryCategory;
    mode: WorkspaceMode;
    aliases: string[];
  }
): Promise<void> {
  const path = `users/${uid}/dictionary/${termId}`;
  const cleanAliases = input.aliases
    .map((a) => sanitizeText(a, 80))
    .filter(Boolean)
    .slice(0, 15);

  if (cleanAliases.length === 0) {
    throw new Error('At least one spoken alias is required.');
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'dictionary', termId), {
      canonical: sanitizeText(input.canonical, 120, 'Term'),
      category: input.category,
      mode: input.mode,
      aliases: cleanAliases,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDictionaryTerm(uid: string, termId: string): Promise<void> {
  const path = `users/${uid}/dictionary/${termId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'dictionary', termId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addTeamSnippet(
  uid: string,
  input: {
    trigger: string;
    expansion: string;
    mode: WorkspaceMode;
    category: string;
  }
): Promise<string> {
  const snippetId = makeDocId('snip');
  const path = `users/${uid}/snippets/${snippetId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'snippets', snippetId), {
      ownerId: uid,
      trigger: sanitizeText(input.trigger, 100, 'trigger'),
      expansion: sanitizeText(input.expansion, 800, 'expansion'),
      mode: input.mode,
      category: sanitizeText(input.category, 60, 'Protocol'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return snippetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTeamSnippet(
  uid: string,
  snippetId: string,
  input: {
    trigger: string;
    expansion: string;
    mode: WorkspaceMode;
    category: string;
  }
): Promise<void> {
  const path = `users/${uid}/snippets/${snippetId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'snippets', snippetId), {
      trigger: sanitizeText(input.trigger, 100, 'trigger'),
      expansion: sanitizeText(input.expansion, 800, 'expansion'),
      mode: input.mode,
      category: sanitizeText(input.category, 60, 'Protocol'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeamSnippet(uid: string, snippetId: string): Promise<void> {
  const path = `users/${uid}/snippets/${snippetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'snippets', snippetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function sanitizeFields(mode: WorkspaceMode, fields: StructuredFields): StructuredFields {
  if (mode === 'clinic') {
    const c = fields as ClinicFields;
    return {
      chiefComplaint: String(c.chiefComplaint ?? '').slice(0, 600),
      symptoms: String(c.symptoms ?? '').slice(0, 800),
      prescriptions: String(c.prescriptions ?? '').slice(0, 1000),
      labOrders: String(c.labOrders ?? '').slice(0, 600),
      followUpAdvice: String(c.followUpAdvice ?? '').slice(0, 1200),
    };
  }
  const f = fields as FieldOpsFields;
  return {
    zoneFacility: String(f.zoneFacility ?? '').slice(0, 400),
    damagedSkus: String(f.damagedSkus ?? '').slice(0, 800),
    stockDiscrepancies: String(f.stockDiscrepancies ?? '').slice(0, 800),
    safetyHazards: String(f.safetyHazards ?? '').slice(0, 800),
    equipmentChecks: String(f.equipmentChecks ?? '').slice(0, 800),
    dispatchDelays: String(f.dispatchDelays ?? '').slice(0, 800),
  };
}

export async function saveVoiceLog(
  uid: string,
  input: {
    mode: WorkspaceMode;
    role: string;
    recordRef?: string;
    rawTranscript: string;
    normalizedTranscript: string;
    matchedTermsCount: number;
    wordCount: number;
    engine: StructuringEngine;
    fields: StructuredFields;
    summaryText: string;
  }
): Promise<string> {
  const logId = makeDocId('log');
  const logPath = `users/${uid}/logs/${logId}`;
  const safeWordCount = Math.min(2000, Math.max(0, Math.round(input.wordCount)));
  const safeMatchCount = Math.min(500, Math.max(0, Math.round(input.matchedTermsCount)));
  const safeRecordRef = sanitizeText(input.recordRef || '', 100, '');

  try {
    await setDoc(doc(db, 'users', uid, 'logs', logId), {
      ownerId: uid,
      mode: input.mode,
      role: sanitizeText(input.role, 60, input.mode === 'clinic' ? 'Doctor' : 'Shift Supervisor'),
      recordRef: safeRecordRef,
      rawTranscript: sanitizeText(input.rawTranscript, 4000, 'Empty transcript'),
      normalizedTranscript: sanitizeText(input.normalizedTranscript, 5000, 'Empty transcript'),
      matchedTermsCount: safeMatchCount,
      wordCount: safeWordCount,
      engine: input.engine,
      fields: sanitizeFields(input.mode, input.fields),
      summaryText: String(input.summaryText ?? '').slice(0, 3000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, logPath);
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      totalWordsLogged: increment(safeWordCount),
      totalLogsCount: increment(1),
      totalMatchedTerms: increment(safeMatchCount),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return logId;
}

export async function deleteVoiceLog(uid: string, logId: string): Promise<void> {
  const path = `users/${uid}/logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
