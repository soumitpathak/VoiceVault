import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Building2, Mic, ShieldCheck, Stethoscope } from 'lucide-react';
import { CLINIC_ROLES, FIELD_ROLES } from '../data/seedData';
import { auth, googleProvider } from '../lib/firebase';
import { WorkspaceMode } from '../types/voicevault';

export const PENDING_PORTAL_KEY = 'voicevault_pending_portal';

export function LoginHomePage() {
  const [selectedPortal, setSelectedPortal] = useState<WorkspaceMode>('clinic');
  const [selectedRole, setSelectedRole] = useState<string>(CLINIC_ROLES[0]);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isClinic = selectedPortal === 'clinic';
  const roles = isClinic ? CLINIC_ROLES : FIELD_ROLES;

  const handleSelectPortal = (portal: WorkspaceMode) => {
    setSelectedPortal(portal);
    setSelectedRole(portal === 'clinic' ? CLINIC_ROLES[0] : FIELD_ROLES[0]);
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsSigningIn(true);
    try {
      sessionStorage.setItem(
        PENDING_PORTAL_KEY,
        JSON.stringify({ mode: selectedPortal, role: selectedRole })
      );
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
      sessionStorage.removeItem(PENDING_PORTAL_KEY);
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setErrorMessage('Sign-in window was closed before completing authentication.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage('Browser blocked the sign-in popup. Please allow popups and try again.');
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : 'Unable to sign in with Google right now.'
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean single-row top bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span
              className={`w-8 h-8 rounded-lg text-white flex items-center justify-center transition-colors ${
                isClinic ? 'bg-teal-700' : 'bg-amber-600'
              }`}
            >
              <Mic className="w-4 h-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              VoiceVault Bharat
            </span>
          </div>

          <span className="text-xs text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
            Dedicated portals for Outpatient Clinics and Warehouse Operations
          </span>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSigningIn ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      {/* Main focal portal-based login section */}
      <main className="flex-1 flex items-center justify-center px-6 py-12 lg:py-16">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left editorial column tailored to the chosen portal */}
          <div className="lg:col-span-6 space-y-6">
            <p className={`text-sm font-medium ${isClinic ? 'text-teal-700' : 'text-amber-700'}`}>
              {isClinic
                ? 'VoiceVault Clinic Portal · Private Outpatient Care'
                : 'VoiceVault Field Ops Portal · Warehouse & Logistics'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
              {isClinic
                ? 'Keep your eyes on patients. Dictate in Hinglish.'
                : 'Walk the floor hands-free. Log every shift cleanly.'}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {isClinic
                ? 'Doctors, nurses, and front-desk coordinators capture complaints, prescriptions, lab orders, and WhatsApp patient summaries using one shared clinic dictionary.'
                : 'Shift supervisors, quality inspectors, and dispatch leads capture damaged SKUs, manifest shortages, safety hazards, and handover notes in one shared operations workspace.'}
            </p>

            {/* Portal-specific transformation preview */}
            <div className="pt-5 border-t border-slate-200 space-y-2.5">
              <p className="text-xs font-medium text-slate-500">
                {isClinic ? 'Example Outpatient Dictation' : 'Example Floor Walkthrough Dictation'}
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">
                {isClinic
                  ? '“Patient complaining of tez bukhar since 2 days, start Para 650 twice daily after food, order Dengue NS1 and apply viral protocol.”'
                  : '“Walkthrough at bay char: 14 units of sku 902 damaged, maal kam hai by 6 boxes, forklift 2 hydraulic leak, gadi late hai from Bhiwandi hub.”'}
              </p>
              <p
                className={`font-mono text-xs pt-1 ${
                  isClinic ? 'text-teal-800' : 'text-amber-800'
                }`}
              >
                {isClinic
                  ? 'High-Grade Fever · Paracetamol 650mg (Dolo 650) · Dengue NS1 Antigen · Viral Protocol'
                  : 'Loading Bay-04 · SKU-WH-902 · Stock Shortage · Forklift-02 Leak · Dispatch Delay'}
              </p>
            </div>
          </div>

          {/* Right single-elevation Portal + Role Firebase Login Card */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-slate-900">
                  Choose your workspace portal
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Clinical and warehouse teams operate in strictly separated portals with dedicated dictionaries, roles, and log templates.
                </p>
              </div>

              {/* Portal Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleSelectPortal('clinic')}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isClinic
                      ? 'border-teal-600 bg-teal-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Stethoscope
                      className={`w-4 h-4 shrink-0 ${isClinic ? 'text-teal-700' : 'text-slate-500'}`}
                    />
                    <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
                      Outpatient Clinic
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    EHR notes, prescriptions, lab orders &amp; patient WhatsApp summaries.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectPortal('field')}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    !isClinic
                      ? 'border-amber-600 bg-amber-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2
                      className={`w-4 h-4 shrink-0 ${!isClinic ? 'text-amber-700' : 'text-slate-500'}`}
                    />
                    <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
                      Warehouse &amp; Field
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Damaged SKUs, stock variances, safety hazards &amp; shift handovers.
                  </p>
                </button>
              </div>

              {/* Role Seat Picker */}
              <div>
                <p className="text-xs font-medium text-slate-700 mb-2">
                  Sign in as role
                </p>
                <div className="flex flex-wrap gap-2">
                  {roles.map((r) => {
                    const active = selectedRole === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSelectedRole(r)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? isClinic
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

              {/* Firebase Google Auth CTA */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSigningIn}
                  className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span className="whitespace-nowrap">
                    {isSigningIn
                      ? 'Connecting with Google...'
                      : `Continue to ${isClinic ? 'Clinic' : 'Warehouse'} Portal`}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
                >
                  {errorMessage}
                </div>
              )}

              <div className="pt-5 border-t border-slate-100 text-xs text-slate-500 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <span>
                  Secured with Firebase Authentication. Your portal dictionary, snippets, and voice logs sync privately to your account.
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full border-t border-slate-200 bg-white py-4 px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>VoiceVault Bharat</span>
          <span>English · Hindi · Hinglish · Kannada · Tamil · Telugu · Marathi</span>
        </div>
      </footer>
    </div>
  );
}
