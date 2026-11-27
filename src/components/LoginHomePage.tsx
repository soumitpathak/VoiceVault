import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Mic, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function LoginHomePage() {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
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
      {/* Minimal single-row top bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center">
              <Mic className="w-4 h-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              VoiceVault Bharat
            </span>
          </div>

          <span className="text-xs text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
            Outpatient Clinics · Warehouse &amp; Field Operations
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

      {/* Main focal login section */}
      <main className="flex-1 flex items-center justify-center px-6 py-12 lg:py-16">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left editorial column */}
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-medium text-teal-700">
              Voice-first structured logging for Indian teams
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
              Speak naturally in English and Hinglish. Leave with clean records.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              VoiceVault Bharat turns unscripted clinical consultations and warehouse floor walkthroughs into structured EHR entries, WhatsApp summaries, and shift handover notes—normalized with your team&apos;s shared dictionary.
            </p>

            {/* Clean static transformation illustration */}
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <p className="text-xs font-medium text-slate-500">Outpatient Clinic</p>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                    &ldquo;Tez bukhar since 2 days, start Para 650 twice daily and order Dengue NS1.&rdquo;
                  </p>
                  <p className="mt-2 font-mono text-xs text-teal-800">
                    High-Grade Fever · Paracetamol 650mg · Dengue NS1 Antigen
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Warehouse &amp; Field Ops</p>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                    &ldquo;Bay char walkthrough: maal kam hai on SKU 902, gadi late hai from Bhiwandi.&rdquo;
                  </p>
                  <p className="mt-2 font-mono text-xs text-amber-800">
                    Loading Bay-04 · SKU-WH-902 · Stock Shortage · Dispatch Delay
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right single-elevation Firebase Auth Login Card */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-8">
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Sign in to your workspace
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Access your personalized dictionary, reusable protocol snippets, and saved consultation or shift logs.
              </p>

              <div className="mt-8">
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
                    {isSigningIn ? 'Connecting with Google...' : 'Continue with Google'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
                >
                  {errorMessage}
                </div>
              )}

              <div className="mt-8 pt-6 border-t border-slate-100 space-y-2.5 text-xs text-slate-500">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    Authenticated via Firebase Auth. Every user receives a private, persistent dictionary, snippet library, and log archive.
                  </span>
                </div>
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
