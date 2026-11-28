import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  ArrowLeftRight,
  BookOpen,
  Building2,
  FileText,
  LogOut,
  Menu,
  Mic,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { DictionaryManager } from './components/DictionaryManager';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginHomePage, PENDING_PORTAL_KEY } from './components/LoginHomePage';
import { SavedLogsView } from './components/SavedLogsView';
import { TeamImpactView } from './components/TeamImpactView';
import { VoiceWorkspace } from './components/VoiceWorkspace';
import { CLINIC_ROLES, FIELD_ROLES } from './data/seedData';
import { auth } from './lib/firebase';
import {
  addDictionaryTerm,
  addTeamSnippet,
  deleteDictionaryTerm,
  deleteTeamSnippet,
  deleteVoiceLog,
  ensureUserProfileAndSeed,
  restoreDefaultDictionaryAndSnippets,
  saveVoiceLog,
  subscribeDictionary,
  subscribeLogs,
  subscribeSnippets,
  subscribeUserProfile,
  updateDictionaryTerm,
  updateTeamSnippet,
  updateUserPreferences,
} from './lib/firestoreService';
import {
  AppSection,
  DictionaryTerm,
  TeamSnippet,
  UserProfile,
  VoiceLog,
  WorkspaceMode,
} from './types/voicevault';

interface ToastState {
  id: number;
  message: string;
  variant: 'success' | 'error' | 'info';
}

function readPendingPortal(): { mode: WorkspaceMode; role: string } | null {
  try {
    const raw = sessionStorage.getItem(PENDING_PORTAL_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_PORTAL_KEY);
    const parsed = JSON.parse(raw);
    if ((parsed?.mode === 'clinic' || parsed?.mode === 'field') && typeof parsed?.role === 'string') {
      return { mode: parsed.mode, role: parsed.role };
    }
    return null;
  } catch {
    return null;
  }
}

function AuthenticatedWorkspace({ user }: { user: User }) {
  const [section, setSection] = useState<AppSection>('workspace');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [allTerms, setAllTerms] = useState<DictionaryTerm[]>([]);
  const [allSnippets, setAllSnippets] = useState<TeamSnippet[]>([]);
  const [allLogs, setAllLogs] = useState<VoiceLog[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<Error | null>(null);

  const [mode, setMode] = useState<WorkspaceMode>('clinic');
  const [role, setRole] = useState<string>('Doctor');
  const [loadedDraft, setLoadedDraft] = useState<VoiceLog | null>(null);
  const [logsRefFilter, setLogsRefFilter] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [draftModalMode, setDraftModalMode] = useState<WorkspaceMode>('clinic');
  const [draftModalRole, setDraftModalRole] = useState<string>('Doctor');

  const showToast = useCallback(
    (message: string, variant: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now();
      setToast({ id, message, variant });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3400);
    },
    []
  );

  if (initError) {
    throw initError;
  }

  useEffect(() => {
    let active = true;
    const unsubscribers: Array<() => void> = [];

    async function bootstrap() {
      try {
        const pendingSelection = readPendingPortal();
        if (pendingSelection) {
          setMode(pendingSelection.mode);
          setRole(pendingSelection.role);
        }

        await ensureUserProfileAndSeed(user, pendingSelection);
        if (!active) return;

        let syncedInitialPrefs = Boolean(pendingSelection);

        unsubscribers.push(
          subscribeUserProfile(
            user.uid,
            (p) => {
              setProfile(p);
              if (p && !syncedInitialPrefs) {
                syncedInitialPrefs = true;
                setMode(p.preferredMode);
                setRole(p.preferredRole);
              }
            },
            (err) => setInitError(err)
          )
        );

        unsubscribers.push(
          subscribeDictionary(user.uid, setAllTerms, (err) => setInitError(err))
        );

        unsubscribers.push(
          subscribeSnippets(user.uid, setAllSnippets, (err) => setInitError(err))
        );

        unsubscribers.push(
          subscribeLogs(user.uid, setAllLogs, (err) => setInitError(err))
        );

        setIsInitializing(false);
      } catch (err) {
        if (active) {
          setInitError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }

    bootstrap();

    return () => {
      active = false;
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [user]);

  // Strict portal isolation: Clinic Portal only sees Clinic data; Warehouse Portal only sees Field Ops data
  const portalTerms = useMemo(
    () => allTerms.filter((t) => t.mode === mode),
    [allTerms, mode]
  );
  const portalSnippets = useMemo(
    () => allSnippets.filter((s) => s.mode === mode),
    [allSnippets, mode]
  );
  const portalLogs = useMemo(
    () => allLogs.filter((l) => l.mode === mode),
    [allLogs, mode]
  );

  const portalWordsCount = useMemo(
    () => portalLogs.reduce((acc, l) => acc + l.wordCount, 0),
    [portalLogs]
  );

  const openRoleSwitcherModal = () => {
    setDraftModalMode(mode);
    setDraftModalRole(role);
    setMobileNavOpen(false);
    setShowRoleModal(true);
  };

  const handleConfirmRoleSwitch = async () => {
    setMode(draftModalMode);
    setRole(draftModalRole);
    setLogsRefFilter(null);
    setSection('workspace');
    setShowRoleModal(false);
    showToast(
      `Signed into ${draftModalRole} (${
        draftModalMode === 'clinic' ? 'Outpatient Clinic' : 'Warehouse & Field Ops'
      }).`,
      'info'
    );
    try {
      await updateUserPreferences(user.uid, {
        preferredMode: draftModalMode,
        preferredRole: draftModalRole,
      });
    } catch {
      // Non-blocking preference save
    }
  };

  const handleLoadIntoWorkspace = (log: VoiceLog) => {
    setLoadedDraft(log);
    setSection('workspace');
    showToast(`Loaded record into ${role} workspace.`, 'info');
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const authorName =
    profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Team Member';
  const isClinic = mode === 'clinic';

  const navItems: Array<{ id: AppSection; label: string; icon: typeof Mic; count?: number }> = [
    { id: 'workspace', label: 'Voice Capture', icon: Mic },
    {
      id: 'dictionary',
      label: isClinic ? 'Clinic Dictionary' : 'Ops Dictionary',
      icon: BookOpen,
      count: portalTerms.length + portalSnippets.length,
    },
    {
      id: 'logs',
      label: isClinic ? 'Consult Logs' : 'Shift Logs',
      icon: FileText,
      count: portalLogs.length,
    },
    { id: 'team', label: 'Team Directory', icon: Users },
  ];

  const sectionTitles: Record<AppSection, string> = {
    workspace: isClinic ? 'Outpatient Voice Capture' : 'Floor Walkthrough Capture',
    dictionary: isClinic ? 'Shared Clinic Dictionary & Snippets' : 'Shared Operations Dictionary & Checklists',
    logs: isClinic ? 'Saved Clinic Consultations' : 'Saved Warehouse & Shift Logs',
    team: isClinic ? 'Clinic Team Directory & Impact' : 'Operations Team Directory & Impact',
  };

  const initials = authorName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (260px) — Portal Branded */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200">
          <span
            className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${
              isClinic ? 'bg-teal-700' : 'bg-amber-600'
            }`}
          >
            {isClinic ? <Stethoscope className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold tracking-tight text-slate-900 truncate">
              {isClinic ? 'VoiceVault Clinic' : 'VoiceVault Field Ops'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {isClinic ? 'Outpatient Portal' : 'Warehouse & Logistics'}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {typeof item.count === 'number' && (
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Signed-in User Profile + Workspace Portal Switcher in Sidebar Footer */}
        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center gap-3 min-w-0 pb-1">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={authorName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{authorName}</p>
              <p className="text-xs text-slate-500 truncate">{role}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={openRoleSwitcherModal}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Switch Role / Portal</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-sm font-bold text-slate-900">
                {isClinic ? 'VoiceVault Clinic' : 'VoiceVault Field Ops'}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-slate-100 text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {typeof item.count === 'number' && (
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2.5">
              <div>
                <p className="text-sm font-medium text-slate-900 truncate">{authorName}</p>
                <p className="text-xs text-slate-500 truncate">{role}</p>
              </div>
              <button
                type="button"
                onClick={openRoleSwitcherModal}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Switch Role / Portal
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean single-row contextual header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                {isClinic ? 'Clinic Portal' : 'Warehouse Portal'}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {sectionTitles[section]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
              {portalWordsCount.toLocaleString('en-IN')} words · {portalLogs.length} logs
            </span>
            {section !== 'workspace' && (
              <button
                type="button"
                onClick={() => setSection('workspace')}
                className={`px-3.5 py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isClinic ? 'bg-teal-700 hover:bg-teal-800' : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                New Voice Log
              </button>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {isInitializing ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-16 bg-white border border-slate-200 rounded-xl" />
              <div className="h-72 bg-white border border-slate-200 rounded-xl" />
              <div className="h-44 bg-white border border-slate-200 rounded-xl" />
            </div>
          ) : (
            <>
              {section === 'workspace' && (
                <VoiceWorkspace
                  mode={mode}
                  role={role}
                  authorName={authorName}
                  terms={portalTerms}
                  snippets={portalSnippets}
                  recentLogs={portalLogs}
                  loadedDraft={loadedDraft}
                  onConsumeLoadedDraft={() => setLoadedDraft(null)}
                  onQuickAddTerm={async (input) => {
                    await addDictionaryTerm(user.uid, input);
                  }}
                  onSaveLog={async (payload) => {
                    await saveVoiceLog(user.uid, payload);
                  }}
                  onOpenDictionary={() => setSection('dictionary')}
                  onOpenLogs={(filterRef?: string) => {
                    setLogsRefFilter(filterRef || null);
                    setSection('logs');
                  }}
                  onToast={showToast}
                />
              )}

              {section === 'dictionary' && (
                <DictionaryManager
                  activeMode={mode}
                  terms={portalTerms}
                  snippets={portalSnippets}
                  onAddTerm={async (input) => {
                    await addDictionaryTerm(user.uid, input);
                  }}
                  onUpdateTerm={async (id, input) => {
                    await updateDictionaryTerm(user.uid, id, input);
                  }}
                  onDeleteTerm={async (id) => {
                    await deleteDictionaryTerm(user.uid, id);
                  }}
                  onAddSnippet={async (input) => {
                    await addTeamSnippet(user.uid, input);
                  }}
                  onUpdateSnippet={async (id, input) => {
                    await updateTeamSnippet(user.uid, id, input);
                  }}
                  onDeleteSnippet={async (id) => {
                    await deleteTeamSnippet(user.uid, id);
                  }}
                  onRestoreDefaults={async () => {
                    await restoreDefaultDictionaryAndSnippets(
                      user.uid,
                      new Set(allTerms.map((t) => t.id)),
                      new Set(allSnippets.map((s) => s.id))
                    );
                  }}
                  onToast={showToast}
                />
              )}

              {section === 'logs' && (
                <SavedLogsView
                  activeMode={mode}
                  activeRole={role}
                  authorName={authorName}
                  logs={portalLogs}
                  initialRefFilter={logsRefFilter}
                  onClearInitialRefFilter={() => setLogsRefFilter(null)}
                  onLoadIntoWorkspace={handleLoadIntoWorkspace}
                  onDeleteLog={async (id) => {
                    await deleteVoiceLog(user.uid, id);
                  }}
                  onGoToWorkspace={() => setSection('workspace')}
                  onToast={showToast}
                />
              )}

              {section === 'team' && (
                <TeamImpactView
                  activeMode={mode}
                  activeRole={role}
                  profile={profile}
                  logs={portalLogs}
                  dictionaryCount={portalTerms.length}
                  snippetsCount={portalSnippets.length}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Explicit Role / Portal Switch Modal (Account-level only) */}
      {showRoleModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Switch Role or Portal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Switch Role or Portal
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Your workspace stays strictly locked to the selected role during documentation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close role switcher"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700">Workspace Portal</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftModalMode('clinic');
                    setDraftModalRole(CLINIC_ROLES[0]);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    draftModalMode === 'clinic'
                      ? 'border-teal-600 bg-teal-50/60 text-teal-900'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Stethoscope className="w-4 h-4 shrink-0" />
                  <span className="truncate">Outpatient Clinic</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftModalMode('field');
                    setDraftModalRole(FIELD_ROLES[0]);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    draftModalMode === 'field'
                      ? 'border-amber-600 bg-amber-50/60 text-amber-900'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">Warehouse &amp; Field</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700">Assigned Role</p>
              <div className="flex flex-wrap gap-2">
                {(draftModalMode === 'clinic' ? CLINIC_ROLES : FIELD_ROLES).map((r) => {
                  const selected = draftModalRole === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDraftModalRole(r)}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        selected
                          ? draftModalMode === 'clinic'
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRoleSwitch}
                className={`px-4 py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  draftModalMode === 'clinic'
                    ? 'bg-teal-700 hover:bg-teal-800'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                Switch to {draftModalRole}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl text-xs font-medium shadow-lg border transition-opacity ${
            toast.variant === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : toast.variant === 'success'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-white text-slate-900 border-slate-200'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading VoiceVault Bharat...</p>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {user ? <AuthenticatedWorkspace user={user} /> : <LoginHomePage />}
    </ErrorBoundary>
  );
}
