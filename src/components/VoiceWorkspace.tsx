import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ClipboardCopy,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Wand2,
} from 'lucide-react';
import { CLINIC_ROLES, DEMO_PRESETS, FIELD_ROLES } from '../data/seedData';
import {
  countWords,
  createEmptyFields,
  formatStructuredLogForCopy,
  formatSummaryText,
  normalizeTranscript,
  parseStructuredFieldsLocal,
} from '../lib/normalizationEngine';
import {
  ClinicFields,
  DictionaryTerm,
  FieldOpsFields,
  StructuredFields,
  StructuringEngine,
  TeamSnippet,
  VoiceLog,
  WorkspaceMode,
} from '../types/voicevault';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
}

type PipelineStatus = 'Ready' | 'Listening...' | 'Normalizing...' | 'Structuring with Gemini AI...' | 'Structured';

interface VoiceWorkspaceProps {
  mode: WorkspaceMode;
  role: string;
  authorName: string;
  terms: DictionaryTerm[];
  snippets: TeamSnippet[];
  recentLogs: VoiceLog[];
  loadedDraft: VoiceLog | null;
  onConsumeLoadedDraft: () => void;
  onModeChange: (mode: WorkspaceMode) => void;
  onRoleChange: (role: string) => void;
  onSaveLog: (payload: {
    mode: WorkspaceMode;
    role: string;
    rawTranscript: string;
    normalizedTranscript: string;
    matchedTermsCount: number;
    wordCount: number;
    engine: StructuringEngine;
    fields: StructuredFields;
    summaryText: string;
  }) => Promise<void>;
  onOpenDictionary: () => void;
  onOpenLogs: () => void;
  onToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function VoiceWorkspace({
  mode,
  role,
  authorName,
  terms,
  snippets,
  recentLogs,
  loadedDraft,
  onConsumeLoadedDraft,
  onModeChange,
  onRoleChange,
  onSaveLog,
  onOpenDictionary,
  onOpenLogs,
  onToast,
}: VoiceWorkspaceProps) {
  const [rawTranscript, setRawTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [engine, setEngine] = useState<StructuringEngine>('local');
  const [status, setStatus] = useState<PipelineStatus>('Ready');
  const [fields, setFields] = useState<StructuredFields>(() => createEmptyFields(mode));
  const [summaryText, setSummaryText] = useState('');
  const [summaryEditedManually, setSummaryEditedManually] = useState(false);
  const [isStructuringAI, setIsStructuringAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'log' | 'summary' | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isClinic = mode === 'clinic';
  const roles = isClinic ? CLINIC_ROLES : FIELD_ROLES;
  const modePresets = useMemo(() => DEMO_PRESETS.filter((p) => p.mode === mode), [mode]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  // Reset structured fields cleanly when switching mode (unless loading a draft)
  const prevModeRef = useRef<WorkspaceMode>(mode);
  useEffect(() => {
    if (prevModeRef.current !== mode) {
      prevModeRef.current = mode;
      setRawTranscript('');
      setInterimTranscript('');
      setFields(createEmptyFields(mode));
      setSummaryText('');
      setSummaryEditedManually(false);
      setAiError(null);
      setStatus('Ready');
    }
  }, [mode]);

  // Load a previously saved log into the editor when requested
  useEffect(() => {
    if (!loadedDraft) return;
    prevModeRef.current = loadedDraft.mode;
    setRawTranscript(loadedDraft.rawTranscript);
    setInterimTranscript('');
    setFields(loadedDraft.fields);
    setSummaryText(loadedDraft.summaryText);
    setSummaryEditedManually(true);
    setEngine(loadedDraft.engine);
    setStatus('Structured');
    setAiError(null);
    onConsumeLoadedDraft();
  }, [loadedDraft, onConsumeLoadedDraft]);

  const combinedRaw = useMemo(() => {
    if (!interimTranscript) return rawTranscript;
    return rawTranscript ? `${rawTranscript} ${interimTranscript}` : interimTranscript;
  }, [rawTranscript, interimTranscript]);

  const normalization = useMemo(
    () => normalizeTranscript(combinedRaw, mode, terms, snippets),
    [combinedRaw, mode, terms, snippets]
  );

  const wordCount = useMemo(() => countWords(combinedRaw), [combinedRaw]);

  // Automatically run local structuring when transcript or dictionary changes in local mode
  useEffect(() => {
    if (!combinedRaw.trim()) {
      setFields(createEmptyFields(mode));
      setSummaryText('');
      setSummaryEditedManually(false);
      if (!isListening) setStatus('Ready');
      return;
    }

    if (engine === 'local') {
      const parsed = parseStructuredFieldsLocal(
        normalization.normalizedText,
        mode,
        normalization.matches,
        role,
        authorName
      );
      setFields(parsed.fields);
      if (!summaryEditedManually) {
        setSummaryText(parsed.summaryText);
      }
      if (!isListening) {
        setStatus('Structured');
      }
    }
  }, [
    combinedRaw,
    normalization.normalizedText,
    normalization.matches,
    mode,
    role,
    authorName,
    engine,
    isListening,
    summaryEditedManually,
  ]);

  const runGeminiStructuring = useCallback(
    async (textToParse?: string) => {
      const targetRaw = textToParse ?? rawTranscript;
      const targetNorm = textToParse
        ? normalizeTranscript(textToParse, mode, terms, snippets).normalizedText
        : normalization.normalizedText;

      if (!targetNorm.trim()) {
        onToast('Capture or enter a transcript before running Gemini AI.', 'info');
        return;
      }

      setAiError(null);
      setIsStructuringAI(true);
      setStatus('Structuring with Gemini AI...');

      try {
        const res = await fetch('/api/structure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            role,
            authorName,
            rawTranscript: targetRaw,
            normalizedTranscript: targetNorm,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gemini structuring request failed.');
        }
        setFields(data.fields);
        setSummaryText(data.summaryText || formatSummaryText(mode, data.fields, role, authorName));
        setSummaryEditedManually(false);
        setStatus('Structured');
        onToast('Structured with Gemini AI.', 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Gemini structuring endpoint.';
        setAiError(msg);
        setStatus('Ready');
        onToast(msg, 'error');
      } finally {
        setIsStructuringAI(false);
      }
    },
    [rawTranscript, normalization.normalizedText, mode, role, authorName, terms, snippets, onToast]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      onToast(
        'Web Speech API is not supported in this browser. Use Wispr Flow dictation input or demo presets.',
        'info'
      );
      textareaRef.current?.focus();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        setStatus('Listening...');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalChunk += piece;
          } else {
            interimChunk += piece;
          }
        }
        if (finalChunk.trim()) {
          setRawTranscript((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
          setSummaryEditedManually(false);
        }
        setInterimTranscript(interimChunk.trim());
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed') {
          onToast('Microphone permission denied. Allow mic access or paste Wispr Flow dictation.', 'error');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          onToast(`Microphone error: ${event.error}`, 'error');
        }
        setIsListening(false);
        setInterimTranscript('');
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      onToast('Could not start microphone capture. Try pasting Wispr Flow text or selecting a preset.', 'error');
    }
  }, [onToast]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Cleanup recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleCopyStructuredLog = useCallback(async () => {
    if (!combinedRaw.trim()) {
      onToast('Nothing to copy yet. Dictate or load a sample preset first.', 'info');
      return;
    }
    const text = formatStructuredLogForCopy(
      mode,
      fields,
      role,
      authorName,
      normalization.matches.length
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget('log');
      onToast('Structured log copied to clipboard.', 'success');
      setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      onToast('Clipboard access failed in this browser context.', 'error');
    }
  }, [combinedRaw, mode, fields, role, authorName, normalization.matches.length, onToast]);

  const handleCopySummary = useCallback(async () => {
    if (!summaryText.trim()) {
      onToast('No summary generated yet.', 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedTarget('summary');
      onToast(
        isClinic ? 'Patient WhatsApp summary copied.' : 'Shift handover note copied.',
        'success'
      );
      setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      onToast('Clipboard access failed in this browser context.', 'error');
    }
  }, [summaryText, isClinic, onToast]);

  // Keyboard shortcuts: Alt+V (toggle voice), Space when not focused in input (toggle voice), Ctrl/Cmd+Shift+C (copy log)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        toggleListening();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopyStructuredLog();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement | null)?.isContentEditable;
      if (e.code === 'Space' && !isEditable && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        toggleListening();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleListening, handleCopyStructuredLog]);

  const handleFieldChange = (key: string, value: string) => {
    setFields((prev) => {
      const updated = { ...prev, [key]: value } as StructuredFields;
      if (!summaryEditedManually) {
        setSummaryText(formatSummaryText(mode, updated, role, authorName));
      }
      return updated;
    });
  };

  const handleApplyPreset = (presetTranscript: string, presetRole: string) => {
    if (isListening) stopListening();
    onRoleChange(presetRole);
    setSummaryEditedManually(false);
    setAiError(null);
    setRawTranscript(presetTranscript);
    if (engine === 'gemini') {
      runGeminiStructuring(presetTranscript);
    } else {
      onToast('Demo transcript loaded and normalized.', 'info');
    }
  };

  const handleClear = () => {
    if (isListening) stopListening();
    setRawTranscript('');
    setInterimTranscript('');
    setFields(createEmptyFields(mode));
    setSummaryText('');
    setSummaryEditedManually(false);
    setAiError(null);
    setStatus('Ready');
  };

  const handleSave = async () => {
    if (!combinedRaw.trim()) {
      onToast('Capture or dictate a note before saving.', 'info');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveLog({
        mode,
        role,
        rawTranscript: combinedRaw.trim(),
        normalizedTranscript: normalization.normalizedText || combinedRaw.trim(),
        matchedTermsCount: normalization.matches.length,
        wordCount,
        engine,
        fields,
        summaryText,
      });
      onToast(
        isClinic ? 'Consultation note saved to your archive.' : 'Field inspection log saved to your archive.',
        'success'
      );
    } catch {
      // Error surfaced via toast or boundary
    } finally {
      setIsSaving(false);
    }
  };

  const accentPrimaryBg = isClinic
    ? 'bg-teal-700 hover:bg-teal-800'
    : 'bg-amber-600 hover:bg-amber-700';
  const accentText = isClinic ? 'text-teal-700' : 'text-amber-700';
  const accentHighlight = isClinic
    ? 'bg-teal-50 text-teal-900 border-b border-teal-400'
    : 'bg-amber-50 text-amber-900 border-b border-amber-400';

  const activeModeLogs = useMemo(
    () => recentLogs.filter((l) => l.mode === mode).slice(0, 3),
    [recentLogs, mode]
  );

  return (
    <div className="space-y-8">
      {/* Workspace Toolbar: Mode Switcher, Role Selector, Structuring Engine */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Setting Switcher */}
          <div
            role="tablist"
            aria-label="Workspace setting"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'clinic'}
              onClick={() => onModeChange('clinic')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'clinic'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Private Outpatient Clinic
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'field'}
              onClick={() => onModeChange('field')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'field'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Warehouse &amp; Field Ops
            </button>
          </div>

          {/* Role Selector */}
          <div className="flex items-center gap-2">
            <label htmlFor="role-select" className="text-xs text-slate-500 whitespace-nowrap">
              Active Role
            </label>
            <select
              id="role-select"
              value={roles.includes(role as never) ? role : roles[0]}
              onChange={(e) => onRoleChange(e.target.value)}
              className="text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-400 cursor-pointer"
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Structuring Engine Toggle */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 whitespace-nowrap">Structuring</span>
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setEngine('local');
                setAiError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                engine === 'local'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Local Parser
            </button>
            <button
              type="button"
              onClick={() => {
                setEngine('gemini');
                if (rawTranscript.trim()) {
                  runGeminiStructuring(rawTranscript);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                engine === 'gemini'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Gemini AI
            </button>
          </div>
        </div>
      </section>

      {/* STEP 1: Hero Voice Capture Zone */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              01. Voice Capture &amp; Dictation
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Speak naturally in English, Hindi, Hinglish, Kannada, Tamil, Telugu, or Marathi — or dictate with Wispr Flow directly into the capture field.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
            <span
              className={
                isListening
                  ? 'text-red-600 font-semibold'
                  : status === 'Structured'
                    ? accentText + ' font-medium'
                    : 'text-slate-500'
              }
            >
              {status}
            </span>
            <span aria-hidden="true">·</span>
            <span>{wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span>Space / Alt+V</span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Primary Microphone Control */}
          <div className="lg:col-span-4 flex flex-col justify-between bg-slate-50 border border-slate-200 rounded-xl p-5">
            <div className="space-y-4">
              <button
                type="button"
                onClick={toggleListening}
                className={`w-full py-5 px-5 rounded-xl text-white font-medium transition-colors flex flex-col items-center justify-center gap-3 cursor-pointer ${
                  isListening ? 'bg-red-600 hover:bg-red-700' : accentPrimaryBg
                }`}
              >
                <span className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center">
                  {isListening ? (
                    <Square className="w-5 h-5 fill-current" />
                  ) : speechSupported ? (
                    <Mic className="w-6 h-6" />
                  ) : (
                    <MicOff className="w-6 h-6" />
                  )}
                </span>
                <span className="text-sm font-semibold whitespace-nowrap">
                  {isListening ? 'Stop Voice Capture' : 'Start Voice Capture'}
                </span>
                <span className="text-xs text-white/80">
                  {isListening ? 'Listening in English + Indian accents' : 'Click or press Space / Alt+V'}
                </span>
              </button>

              {/* Live Waveform Visualizer (active only when recording) */}
              <div
                aria-label="Microphone audio level"
                className="h-10 flex items-center justify-center gap-1.5 px-3"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-colors ${
                      isListening
                        ? 'h-7 vv-wave-bar ' + (isClinic ? 'bg-teal-600' : 'bg-amber-600')
                        : 'h-1.5 bg-slate-300'
                    }`}
                    style={
                      isListening
                        ? { animationDelay: `${(idx % 5) * 110}ms` }
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <p className="text-xs font-medium text-slate-600">
                One-click code-switched samples
              </p>
              <div className="space-y-2">
                {modePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.transcript, preset.role)}
                    className="w-full text-left px-3 py-2.5 bg-white border border-slate-200 rounded-lg hover:border-slate-400 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 truncate">
                        {preset.title}
                      </span>
                      <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                        {preset.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                      {preset.languageHint}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Wispr Flow / Direct Dictation Input Box */}
          <div className="lg:col-span-8 flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-2">
              <label htmlFor="raw-transcript" className="text-xs font-medium text-slate-700">
                Live Transcript &amp; Wispr Flow Dictation Box
              </label>
              <div className="flex items-center gap-3">
                {engine === 'gemini' && (
                  <button
                    type="button"
                    disabled={isStructuringAI || !combinedRaw.trim()}
                    onClick={() => runGeminiStructuring()}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:text-teal-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    {isStructuringAI ? 'Structuring...' : 'Re-run Gemini AI'}
                  </button>
                )}
                {combinedRaw.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <textarea
              ref={textareaRef}
              id="raw-transcript"
              value={combinedRaw}
              onChange={(e) => {
                setRawTranscript(e.target.value);
                setInterimTranscript('');
                setSummaryEditedManually(false);
              }}
              rows={9}
              maxLength={4000}
              placeholder={
                isClinic
                  ? 'Start speaking or paste Wispr Flow dictation here... e.g. "Patient complaining of tez bukhar since two days, start Para 650 twice daily after food, order Dengue NS1 and apply viral protocol."'
                  : 'Start speaking or paste Wispr Flow dictation here... e.g. "Walkthrough at bay char: 14 units of sku 902 damaged, maal kam hai by 6 boxes, forklift 2 hydraulic leak spotted, gadi late hai from Bhiwandi hub."'
              }
              className="flex-1 w-full rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 leading-relaxed placeholder:text-slate-400 focus:outline-none focus:border-slate-400 resize-y"
            />

            {aiError && (
              <div
                role="alert"
                className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-700"
              >
                <span>{aiError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEngine('local');
                    setAiError(null);
                  }}
                  className="font-medium underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Use Local Parser
                </button>
              </div>
            )}

            {!speechSupported && (
              <p className="mt-2 text-xs text-slate-500">
                Browser microphone capture is unavailable in this environment—paste Wispr Flow dictated text or click any sample utterance on the left.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* STEP 2: Team Dictionary & Snippet Normalization */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              02. Team Dictionary &amp; Snippet Normalization
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Regional phrases, Hinglish aliases, medication brands, SKU codes, and protocol triggers normalized automatically.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className={`font-mono font-medium tabular-nums ${accentText}`}>
              {normalization.matches.length}{' '}
              {normalization.matches.length === 1 ? 'term matched' : 'terms matched'}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <button
              type="button"
              onClick={onOpenDictionary}
              className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Manage Dictionary
            </button>
          </div>
        </div>

        {combinedRaw.trim() ? (
          <div className="mt-5 space-y-5">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-7">
              {normalization.segments.map((seg, i) =>
                seg.match ? (
                  <mark
                    key={i}
                    title={`Spoken: "${seg.match.spoken}" (${seg.match.category})`}
                    className={`px-1 py-0.5 rounded-xs font-medium ${accentHighlight}`}
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={i}>{seg.text}</span>
                )
              )}
            </div>

            {normalization.matches.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4 font-medium">Spoken Phrase</th>
                      <th className="py-2 pr-4 font-medium">Normalized Output</th>
                      <th className="py-2 font-medium text-right">Type / Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {normalization.matches.map((m, idx) => (
                      <tr key={`${m.spoken}-${idx}`} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-4 font-mono text-slate-600 whitespace-nowrap">
                          &ldquo;{m.spoken}&rdquo;
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">
                          {m.canonical}
                        </td>
                        <td className="py-2.5 text-right text-slate-500 whitespace-nowrap">
                          {m.kind === 'snippet' ? 'Snippet' : 'Term'} · {m.category}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-5 text-sm text-slate-500">
            Normalized text and matched Hinglish/jargon mappings will appear here as soon as you capture voice or select a sample transcript.
          </p>
        )}
      </section>

      {/* STEP 3: Structured Fields & Instant Export */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              03. Structured Record &amp; Instant Export
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Review or refine any structured field before copying to your EHR, WMS/ERP, or WhatsApp operations chat.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyStructuredLog}
              disabled={!combinedRaw.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedTarget === 'log' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ClipboardCopy className="w-3.5 h-3.5" />
              )}
              Copy Structured Log
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              disabled={!summaryText.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedTarget === 'summary' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <MessageSquareText className="w-3.5 h-3.5" />
              )}
              {isClinic ? 'Copy WhatsApp Summary' : 'Copy Shift Handover'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !combinedRaw.trim()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${accentPrimaryBg}`}
            >
              <Save className="w-3.5 h-3.5" />
              {isSaving ? 'Saving...' : isClinic ? 'Save to Clinic Log' : 'Save to Shift Log'}
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Structured Editable Fields */}
          <div className="lg:col-span-7 space-y-4">
            {isClinic ? (
              <>
                <StructuredFieldInput
                  id="field-chief-complaint"
                  label="Chief Complaint"
                  value={(fields as ClinicFields).chiefComplaint}
                  onChange={(v) => handleFieldChange('chiefComplaint', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-symptoms"
                  label="Symptoms & Vitals"
                  value={(fields as ClinicFields).symptoms}
                  onChange={(v) => handleFieldChange('symptoms', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-prescriptions"
                  label="Prescriptions"
                  value={(fields as ClinicFields).prescriptions}
                  onChange={(v) => handleFieldChange('prescriptions', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-lab-orders"
                  label="Lab Orders"
                  value={(fields as ClinicFields).labOrders}
                  onChange={(v) => handleFieldChange('labOrders', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-follow-up"
                  label="Follow-Up Advice"
                  value={(fields as ClinicFields).followUpAdvice}
                  onChange={(v) => handleFieldChange('followUpAdvice', v)}
                  rows={3}
                />
              </>
            ) : (
              <>
                <StructuredFieldInput
                  id="field-zone"
                  label="Zone / Facility"
                  value={(fields as FieldOpsFields).zoneFacility}
                  onChange={(v) => handleFieldChange('zoneFacility', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-damaged"
                  label="Damaged SKUs"
                  value={(fields as FieldOpsFields).damagedSkus}
                  onChange={(v) => handleFieldChange('damagedSkus', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-stock"
                  label="Stock Discrepancies"
                  value={(fields as FieldOpsFields).stockDiscrepancies}
                  onChange={(v) => handleFieldChange('stockDiscrepancies', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-safety"
                  label="Safety Hazards"
                  value={(fields as FieldOpsFields).safetyHazards}
                  onChange={(v) => handleFieldChange('safetyHazards', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-equipment"
                  label="Equipment Checks"
                  value={(fields as FieldOpsFields).equipmentChecks}
                  onChange={(v) => handleFieldChange('equipmentChecks', v)}
                  rows={2}
                />
                <StructuredFieldInput
                  id="field-dispatch"
                  label="Dispatch Delays"
                  value={(fields as FieldOpsFields).dispatchDelays}
                  onChange={(v) => handleFieldChange('dispatchDelays', v)}
                  rows={2}
                />
              </>
            )}
          </div>

          {/* Ready-to-Share Summary Preview */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="summary-preview" className="text-xs font-medium text-slate-700">
                {isClinic ? 'Patient WhatsApp Summary' : 'Shift Handover Note (WMS / Ops Chat)'}
              </label>
              {summaryEditedManually && (
                <button
                  type="button"
                  onClick={() => {
                    setSummaryEditedManually(false);
                    setSummaryText(formatSummaryText(mode, fields, role, authorName));
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-900 underline cursor-pointer"
                >
                  Re-sync from fields
                </button>
              )}
            </div>
            <textarea
              id="summary-preview"
              value={summaryText}
              onChange={(e) => {
                setSummaryEditedManually(true);
                setSummaryText(e.target.value);
              }}
              rows={13}
              maxLength={3000}
              placeholder={
                isClinic
                  ? 'Formatted patient WhatsApp summary will appear here...'
                  : 'Formatted shift handover note will appear here...'
              }
              className="flex-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-slate-400 resize-y"
            />
            <p className="mt-2 text-[11px] text-slate-500">
              Shortcut: Press Ctrl/Cmd + Shift + C anytime to copy the structured record.
            </p>
          </div>
        </div>
      </section>

      {/* Compact Recent Saved Logs Feed */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Your Recent {isClinic ? 'Clinic Consultations' : 'Field Ops Logs'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Saved privately to your VoiceVault account.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLogs}
            className="text-xs font-medium text-slate-700 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
          >
            View all logs ({recentLogs.length})
          </button>
        </div>

        {activeModeLogs.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No {isClinic ? 'consultation' : 'field ops'} logs saved yet. Dictate or load a sample preset above and click Save.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {activeModeLogs.map((log) => (
              <div
                key={log.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {log.mode === 'clinic'
                      ? (log.fields as ClinicFields).chiefComplaint || log.rawTranscript
                      : (log.fields as FieldOpsFields).zoneFacility || log.rawTranscript}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    {log.role} · {log.wordCount} words · {log.matchedTermsCount} matches ·{' '}
                    {log.createdAt
                      ? log.createdAt.toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Just now'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(log.summaryText);
                    onToast('Summary copied to clipboard.', 'success');
                  }}
                  className="text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Copy summary
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StructuredFieldInput({
  id,
  label,
  value,
  onChange,
  rows,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  rows: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-700 mb-1.5">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 leading-relaxed focus:outline-none focus:border-slate-400 resize-y"
      />
    </div>
  );
}
