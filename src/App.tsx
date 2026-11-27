import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  BookOpen,
  FileText,
  LogOut,
  Menu,
  Mic,
  Users,
  X,
} from 'lucide-react';
import { DictionaryManager } from './components/DictionaryManager';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginHomePage } from './components/LoginHomePage';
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

function AuthenticatedWorkspace({ user }: { user: User }) {
  const [section, setSection] = useState<AppSection>('workspace');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [terms, setTerms] = useState<DictionaryTerm[]>([]);
  const [snippets, setSnippets] = useState<TeamSnippet[]>([]);
  const [logs, setLogs] = useState<VoiceLog[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<Error | null>(null);

  const [mode, setMode] = useState<WorkspaceMode>('clinic');
  const [role, setRole] = useState<string>('Doctor');
  const [loadedDraft, setLoadedDraft] = useState<VoiceLog | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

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

  // Surface Firestore errors cleanly to ErrorBoundary if thrown from async subscriptions
  if (initError) {
    throw initError;
  }

  useEffect(() => {
    let active = true;
    const unsubscribers: Array<() => void> = [];

    async function bootstrap() {
      try {
        await ensureUserProfileAndSeed(user);
        if (!active) return;

        let syncedInitialPrefs = false;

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
          subscribeDictionary(user.uid, setTerms, (err) => setInitError(err))
        );

        unsubscribers.push(
          subscribeSnippets(user.uid, setSnippets, (err) => setInitError(err))
        );

        unsubscribers.push(
          subscribeLogs(user.uid, setLogs, (err) => setInitError(err))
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

  const handleModeChange = async (nextMode: WorkspaceMode) => {
    const nextRole = nextMode === 'clinic' ? CLINIC_ROLES[0] : FIELD_ROLES[0];
    setMode(nextMode);
    setRole(nextRole);
    try {
      await updateUserPreferences(user.uid, {
        preferredMode: nextMode,
        preferredRole: nextRole,
      });
    } catch {
      // Non-blocking preference save
    }
  };

  const handleRoleChange = async (nextRole: string) => {
    setRole(nextRole);
    try {
      await updateUserPreferences(user.uid, { preferredRole: nextRole });
    } catch {
      // Non-blocking preference save
    }
  };

  const handleLoadIntoWorkspace = (log: VoiceLog) => {
    setMode(log.mode);
    setRole(log.role);
    setLoadedDraft(log);
    setSection('workspace');
    showToast('Log loaded into voice workspace.', 'info');
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const authorName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Team Member';
  const isClinic = mode === 'clinic';

  const navItems: Array<{ id: AppSection; label: string; icon: typeof Mic; count?: number }> = [
    { id: 'workspace', label: 'Voice Workspace', icon: Mic },
    { id: 'dictionary', label: 'Team Dictionary', icon: BookOpen, count: terms.length + snippets.length },
    { id: 'logs', label: 'Saved Logs', icon: FileText, count: logs.length },
    { id: 'team', label: 'Team & Impact', icon: Users },
  ];

  const sectionTitles: Record<AppSection, string> = {
    workspace: isClinic ? 'Outpatient Clinic Workspace' : 'Warehouse & Field Ops Workspace',
    dictionary: 'Shared Team Dictionary & Snippets',
    logs: 'Saved Consultation & Shift Logs',
    team: 'Personal Activity & Team Seats',
  };

  const initials = authorName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200">
          <span
            className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${
              isClinic ? 'bg-teal-700' : 'bg-amber-600'
            }`}
          >
            <Mic className="w-4 h-4" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            VoiceVault Bharat
          </span>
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

        {/* Signed-in User Profile Card in Sidebar Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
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
              <span className="font-display text-base font-bold text-slate-900">
                VoiceVault Bharat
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
            <div className="p-4 border-t border-slate-200">
              <p className="text-sm font-medium text-slate-900 truncate">{authorName}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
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
                {authorName}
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
              {(profile?.totalWordsLogged ?? 0).toLocaleString('en-IN')} words · {logs.length} logs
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
                  terms={terms}
                  snippets={snippets}
                  recentLogs={logs}
                  loadedDraft={loadedDraft}
                  onConsumeLoadedDraft={() => setLoadedDraft(null)}
                  onModeChange={handleModeChange}
                  onRoleChange={handleRoleChange}
                  onSaveLog={async (payload) => {
                    await saveVoiceLog(user.uid, payload);
                  }}
                  onOpenDictionary={() => setSection('dictionary')}
                  onOpenLogs={() => setSection('logs')}
                  onToast={showToast}
                />
              )}

              {section === 'dictionary' && (
                <DictionaryManager
                  activeMode={mode}
                  terms={terms}
                  snippets={snippets}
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
                      new Set(terms.map((t) => t.id)),
                      new Set(snippets.map((s) => s.id))
                    );
                  }}
                  onToast={showToast}
                />
              )}

              {section === 'logs' && (
                <SavedLogsView
                  logs={logs}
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
                  profile={profile}
                  logs={logs}
                  dictionaryCount={terms.length}
                  snippetsCount={snippets.length}
                />
              )}
            </>
          )}
        </main>
      </div>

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
