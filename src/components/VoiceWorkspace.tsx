import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ClipboardCopy,
  Download,
  ExternalLink,
  History,
  Languages,
  MessageSquareText,
  Mic,
  MicOff,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { PrintableSlipModal } from './PrintableSlipModal';
import {
  CLINIC_CATEGORIES,
  CLINIC_ROLES,
  DEMO_PRESETS,
  FIELD_CATEGORIES,
  FIELD_ROLES,
} from '../data/seedData';
import {
  countWords,
  createEmptyFields,
  extractRecordRef,
  formatStructuredLogForCopy,
  normalizeTranscript,
  parseStructuredFieldsLocal,
} from '../lib/normalizationEngine';
import { detectRedFlags } from '../lib/redFlagEngine';
import {
  formatLocalizedSummaryLocal,
  speakSummaryAloud,
  stopSpeakingAloud,
  SUMMARY_LANGUAGES,
  SummaryLanguageCode,
} from '../lib/vernacularSummary';
import { detectVoiceCommand, VoiceCommandAction } from '../lib/voiceCommands';
import {
  ClinicFields,
  DictionaryCategory,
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

const SPEECH_LOCALES = [
  { code: 'en-IN', label: 'English (India / Hinglish)' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ta-IN', label: 'Tamil (தமிழ்)' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)' },
  { code: 'mr-IN', label: 'Marathi (मराठी)' },
];

type PipelineStatus =
  | 'Ready'
  | 'Listening...'
  | 'Transcribing voice note...'
  | 'Normalizing...'
  | 'Structuring with Gemini AI...'
  | 'Structured';

interface VoiceWorkspaceProps {
  mode: WorkspaceMode;
  role: string;
  authorName: string;
  terms: DictionaryTerm[];
  snippets: TeamSnippet[];
  recentLogs: VoiceLog[];
  loadedDraft: VoiceLog | null;
  onConsumeLoadedDraft: () => void;
  onRoleChange: (role: string) => void;
  onQuickAddTerm: (input: {
    canonical: string;
    category: DictionaryCategory;
    mode: WorkspaceMode;
    aliases: string[];
  }) => Promise<void>;
  onSaveLog: (payload: {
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
  }) => Promise<void>;
  onOpenDictionary: () => void;
  onOpenLogs: (filterRef?: string) => void;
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
  onRoleChange,
  onQuickAddTerm,
  onSaveLog,
  onOpenDictionary,
  onOpenLogs,
  onToast,
}: VoiceWorkspaceProps) {
  const [rawTranscript, setRawTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechLocale, setSpeechLocale] = useState('en-IN');
  const [engine, setEngine] = useState<StructuringEngine>('local');
  const [geminiAvailable, setGeminiAvailable] = useState<boolean | null>(null);
  const [status, setStatus] = useState<PipelineStatus>('Ready');
  const [fields, setFields] = useState<StructuredFields>(() => createEmptyFields(mode));
  const [summaryLang, setSummaryLang] = useState<SummaryLanguageCode>('en');
  const [summaryText, setSummaryText] = useState('');
  const [summaryEditedManually, setSummaryEditedManually] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isStructuringAI, setIsStructuringAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'log' | 'summary' | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [lastVoiceCommand, setLastVoiceCommand] = useState<string | null>(null);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [recordRef, setRecordRef] = useState('');
  const [recordRefEditedManually, setRecordRefEditedManually] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  // Inline quick-add dictionary state inside Step 2
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAlias, setQuickAlias] = useState('');
  const [quickCanonical, setQuickCanonical] = useState('');
  const [quickCategory, setQuickCategory] = useState<DictionaryCategory>(
    mode === 'clinic' ? 'Medication' : 'Warehouse Zone'
  );
  const [isSavingTerm, setIsSavingTerm] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const isHoldCaptureRef = useRef<boolean>(false);
  const voiceCommandExecutorRef = useRef<(action: VoiceCommandAction, label: string) => void>(
    () => {}
  );

  const isClinic = mode === 'clinic';
  const roles = isClinic ? CLINIC_ROLES : FIELD_ROLES;
  const portalCategories = isClinic ? CLINIC_CATEGORIES : FIELD_CATEGORIES;
  const modePresets = useMemo(() => DEMO_PRESETS.filter((p) => p.mode === mode), [mode]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
      setSpeechSupported(false);
    }

    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.geminiConfigured === 'boolean') {
          setGeminiAvailable(data.geminiConfigured);
        }
      })
      .catch(() => {
        setGeminiAvailable(false);
      });

    return () => {
      stopSpeakingAloud();
    };
  }, []);

  // Reset structured fields cleanly when switching portal
  const prevModeRef = useRef<WorkspaceMode>(mode);
  useEffect(() => {
    if (prevModeRef.current !== mode) {
      prevModeRef.current = mode;
      stopSpeakingAloud();
      setIsSpeaking(false);
      setIsGeneratingAudio(false);
      setRawTranscript('');
      setInterimTranscript('');
      setFields(createEmptyFields(mode));
      setSummaryLang('en');
      setSummaryText('');
      setSummaryEditedManually(false);
      setAiError(null);
      setStatus('Ready');
      setShowQuickAdd(false);
      setUploadedFileName(null);
      setShowPrintModal(false);
      setRecordRef('');
      setRecordRefEditedManually(false);
      setIsVerified(false);
      setQuickCategory(mode === 'clinic' ? 'Medication' : 'Warehouse Zone');
    }
  }, [mode]);

  // Load a previously saved log into the editor when requested
  useEffect(() => {
    if (!loadedDraft) return;
    prevModeRef.current = loadedDraft.mode;
    setRawTranscript(loadedDraft.rawTranscript);
    setInterimTranscript('');
    setFields(loadedDraft.fields);
    setRecordRef(loadedDraft.recordRef || '');
    setRecordRefEditedManually(Boolean(loadedDraft.recordRef));
    setIsVerified(false);
    setSummaryLang('en');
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

  const redFlags = useMemo(
    () => (combinedRaw.trim() ? detectRedFlags(mode, normalization.normalizedText, fields) : []),
    [combinedRaw, mode, normalization.normalizedText, fields]
  );

  const hasP1Alert = useMemo(() => redFlags.some((f) => f.severity === 'P1'), [redFlags]);

  const uniqueRecentRefs = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const log of recentLogs) {
      const ref = (log.recordRef || '').trim();
      if (!ref) continue;
      const key = ref.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(ref);
    }
    return list.slice(0, 12);
  }, [recentLogs]);

  const matchingPriorLogs = useMemo(() => {
    const clean = recordRef.trim().toLowerCase();
    if (!clean) return [];
    return recentLogs.filter((l) => (l.recordRef || '').trim().toLowerCase() === clean);
  }, [recentLogs, recordRef]);

  // Auto-detect spoken OPD/Patient/GRN/Vehicle ID if user hasn't manually typed one
  useEffect(() => {
    if (recordRefEditedManually) return;
    if (!combinedRaw.trim()) {
      setRecordRef('');
      return;
    }
    const detected = extractRecordRef(combinedRaw, mode);
    setRecordRef(detected);
  }, [combinedRaw, mode, recordRefEditedManually]);

  // Automatically run local structuring when transcript, role, language, or shared dictionary changes
  useEffect(() => {
    if (!combinedRaw.trim()) {
      setFields(createEmptyFields(mode));
      setSummaryText('');
      setSummaryEditedManually(false);
      setIsVerified(false);
      if (!isListening && !isTranscribingAudio) setStatus('Ready');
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
        setSummaryText(
          formatLocalizedSummaryLocal(mode, parsed.fields, role, authorName, summaryLang, recordRef)
        );
      }
      if (!isListening && !isTranscribingAudio) {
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
    isTranscribingAudio,
    summaryEditedManually,
    summaryLang,
    recordRef,
  ]);

  const translateSummaryWithGemini = useCallback(
    async (targetLang: SummaryLanguageCode, baseEnglishSummary: string) => {
      if (targetLang === 'en' || !baseEnglishSummary.trim()) return;
      setIsTranslating(true);
      try {
        const res = await fetch('/api/translate-summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            summaryText: baseEnglishSummary,
            targetLanguage: targetLang,
            mode,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gemini translation failed.');
        }
        if (typeof data.translatedText === 'string' && data.translatedText.trim()) {
          setSummaryText(data.translatedText.trim());
          setSummaryEditedManually(true);
        }
      } catch (err) {
        onToast(
          err instanceof Error
            ? err.message
            : 'Using offline localized summary (Gemini translation unavailable).',
          'info'
        );
      } finally {
        setIsTranslating(false);
      }
    },
    [mode, onToast]
  );

  const handleSelectSummaryLanguage = useCallback(
    async (nextLang: SummaryLanguageCode) => {
      stopSpeakingAloud();
      setIsSpeaking(false);
      setIsGeneratingAudio(false);
      setSummaryLang(nextLang);
      setSummaryEditedManually(false);

      if (!combinedRaw.trim()) return;

      const instantLocalized = formatLocalizedSummaryLocal(
        mode,
        fields,
        role,
        authorName,
        nextLang,
        recordRef
      );
      setSummaryText(instantLocalized);

      if (nextLang !== 'en' && geminiAvailable) {
        const englishBase = formatLocalizedSummaryLocal(
          mode,
          fields,
          role,
          authorName,
          'en',
          recordRef
        );
        await translateSummaryWithGemini(nextLang, englishBase);
      }
    },
    [
      combinedRaw,
      mode,
      fields,
      role,
      authorName,
      recordRef,
      geminiAvailable,
      translateSummaryWithGemini,
    ]
  );

  const handleToggleAudioReadback = useCallback(() => {
    if (isSpeaking || isGeneratingAudio) {
      stopSpeakingAloud();
      setIsSpeaking(false);
      setIsGeneratingAudio(false);
      return;
    }
    if (!summaryText.trim()) {
      onToast('Capture a note first to play audio instructions.', 'info');
      return;
    }
    speakSummaryAloud(
      summaryText,
      summaryLang,
      () => {
        setIsGeneratingAudio(false);
        setIsSpeaking(true);
      },
      () => {
        setIsGeneratingAudio(false);
        setIsSpeaking(false);
      },
      (msg) => {
        setIsGeneratingAudio(false);
        setIsSpeaking(false);
        onToast(msg, 'error');
      },
      {
        mode,
        preferServerTts: geminiAvailable !== false,
        onLoading: () => setIsGeneratingAudio(true),
      }
    );
  }, [isSpeaking, isGeneratingAudio, summaryText, summaryLang, mode, geminiAvailable, onToast]);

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
        const englishSummary =
          data.summaryText ||
          formatLocalizedSummaryLocal(mode, data.fields, role, authorName, 'en', recordRef);
        if (summaryLang === 'en') {
          setSummaryText(englishSummary);
        } else {
          setSummaryText(
            formatLocalizedSummaryLocal(mode, data.fields, role, authorName, summaryLang, recordRef)
          );
          await translateSummaryWithGemini(summaryLang, englishSummary);
        }
        setSummaryEditedManually(false);
        setStatus('Structured');
        onToast('Structured with Gemini AI.', 'success');
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to reach Gemini structuring endpoint.';
        setAiError(msg);
        setStatus('Ready');
        onToast(msg, 'error');
      } finally {
        setIsStructuringAI(false);
      }
    },
    [
      rawTranscript,
      normalization.normalizedText,
      mode,
      role,
      authorName,
      recordRef,
      terms,
      snippets,
      summaryLang,
      translateSummaryWithGemini,
      onToast,
    ]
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
      normalization.matches.length,
      recordRef
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget('log');
      onToast('Structured log copied to clipboard.', 'success');
      setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      onToast('Clipboard access failed in this browser context.', 'error');
    }
  }, [combinedRaw, mode, fields, role, authorName, normalization.matches.length, recordRef, onToast]);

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

  const handleClear = useCallback(() => {
    stopListening();
    stopSpeakingAloud();
    setIsSpeaking(false);
    setIsGeneratingAudio(false);
    setRawTranscript('');
    setInterimTranscript('');
    setFields(createEmptyFields(mode));
    setSummaryLang('en');
    setSummaryText('');
    setSummaryEditedManually(false);
    setAiError(null);
    setUploadedFileName(null);
    setRecordRef('');
    setRecordRefEditedManually(false);
    setIsVerified(false);
    setStatus('Ready');
  }, [mode, stopListening]);

  const handleSave = useCallback(async () => {
    if (!combinedRaw.trim()) {
      onToast('Capture or dictate a note before saving.', 'info');
      return;
    }
    if (hasP1Alert && !isVerified) {
      onToast(
        isClinic
          ? 'Please confirm clinician review below before saving a P1-flagged record.'
          : 'Please confirm supervisor safety verification below before saving a P1-flagged log.',
        'error'
      );
      return;
    }
    setIsSaving(true);
    try {
      await onSaveLog({
        mode,
        role,
        recordRef: recordRef.trim() || undefined,
        rawTranscript: combinedRaw.trim(),
        normalizedTranscript: normalization.normalizedText || combinedRaw.trim(),
        matchedTermsCount: normalization.matches.length,
        wordCount,
        engine,
        fields,
        summaryText,
      });
      onToast(
        isClinic
          ? `Saved under ${role} seat in Clinic Log.`
          : `Saved under ${role} seat in Shift Log.`,
        'success'
      );
    } catch {
      // Handled upstream
    } finally {
      setIsSaving(false);
    }
  }, [
    combinedRaw,
    hasP1Alert,
    isVerified,
    onSaveLog,
    mode,
    role,
    recordRef,
    normalization.normalizedText,
    normalization.matches.length,
    wordCount,
    engine,
    fields,
    summaryText,
    isClinic,
    onToast,
  ]);

  // Keep voice command executor always pointing to latest handlers without stale closures
  useEffect(() => {
    voiceCommandExecutorRef.current = (action: VoiceCommandAction, label: string) => {
      setLastVoiceCommand(label);
      setTimeout(() => {
        setLastVoiceCommand((prev) => (prev === label ? null : prev));
      }, 3600);

      switch (action.type) {
        case 'save_log':
          stopListening();
          onToast('Voice command: Saving structured record...', 'info');
          setTimeout(() => {
            handleSave();
          }, 120);
          break;
        case 'copy_summary':
          handleCopySummary();
          break;
        case 'copy_log':
          handleCopyStructuredLog();
          break;
        case 'clear':
          handleClear();
          onToast('Voice command: Transcript cleared.', 'info');
          break;
        case 'read_aloud':
          stopListening();
          handleToggleAudioReadback();
          break;
        case 'set_language':
          handleSelectSummaryLanguage(action.lang);
          onToast(`Voice command: Summary switched to ${action.label}.`, 'success');
          break;
      }
    };
  }, [
    stopListening,
    handleSave,
    handleCopySummary,
    handleCopyStructuredLog,
    handleClear,
    handleToggleAudioReadback,
    handleSelectSummaryLanguage,
    onToast,
  ]);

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

    stopSpeakingAloud();
    setIsSpeaking(false);

    try {
      const recognition = new SpeechRec();
      recognition.lang = speechLocale;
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
          const cmd = detectVoiceCommand(finalChunk);
          if (cmd) {
            if (cmd.cleanedChunk) {
              setRawTranscript((prev) =>
                prev ? `${prev.trim()} ${cmd.cleanedChunk}` : cmd.cleanedChunk
              );
              setSummaryEditedManually(false);
            }
            voiceCommandExecutorRef.current(cmd.action, cmd.label);
          } else {
            setRawTranscript((prev) =>
              prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()
            );
            setSummaryEditedManually(false);
          }
        }
        setInterimTranscript(interimChunk.trim());
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed') {
          onToast(
            'Microphone permission denied. Allow mic access or paste Wispr Flow dictation.',
            'error'
          );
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
      onToast(
        'Could not start microphone capture. Try pasting Wispr Flow text or selecting a preset.',
        'error'
      );
    }
  }, [speechLocale, onToast]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Hold-or-Toggle pointer handlers: quick tap toggles, hold (>380ms) acts as push-to-talk
  const handleMicPointerDown = () => {
    if (isListening) {
      holdStartRef.current = null;
      isHoldCaptureRef.current = false;
      stopListening();
      return;
    }
    holdStartRef.current = Date.now();
    isHoldCaptureRef.current = true;
    startListening();
  };

  const handleMicPointerUp = () => {
    if (!isHoldCaptureRef.current || holdStartRef.current === null) return;
    const heldMs = Date.now() - holdStartRef.current;
    holdStartRef.current = null;
    isHoldCaptureRef.current = false;
    if (heldMs >= 380) {
      stopListening();
    }
  };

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

  const handleExportJson = () => {
    if (!combinedRaw.trim()) {
      onToast('Capture or dictate a note before exporting.', 'info');
      return;
    }
    const payload = {
      product: 'VoiceVault Bharat',
      portal: isClinic ? 'Outpatient Clinic' : 'Warehouse & Field Ops',
      role,
      author: authorName,
      recordRef: recordRef.trim() || null,
      verifiedByAuthor: isVerified,
      summaryLanguage: summaryLang,
      timestamp: new Date().toISOString(),
      wordCount,
      matchedTermsCount: normalization.matches.length,
      redFlags: redFlags.map((f) => ({ severity: f.severity, title: f.title })),
      rawTranscript: combinedRaw.trim(),
      normalizedTranscript: normalization.normalizedText,
      structuredFields: fields,
      summary: summaryText,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `voicevault-${mode}-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast('Exported JSON record for EHR / WMS import.', 'success');
  };

  // Keyboard shortcuts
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
    setIsVerified(false);
    setFields((prev) => {
      const updated = { ...prev, [key]: value } as StructuredFields;
      if (!summaryEditedManually) {
        setSummaryText(
          formatLocalizedSummaryLocal(mode, updated, role, authorName, summaryLang, recordRef)
        );
      }
      return updated;
    });
  };

  const handleApplyPreset = (presetTranscript: string, presetRole: string) => {
    if (isListening) stopListening();
    stopSpeakingAloud();
    setIsSpeaking(false);
    setIsGeneratingAudio(false);
    onRoleChange(presetRole);
    setSummaryLang('en');
    setSummaryEditedManually(false);
    setRecordRefEditedManually(false);
    setRecordRef(extractRecordRef(presetTranscript, mode));
    setIsVerified(false);
    setAiError(null);
    setRawTranscript(presetTranscript);
    if (engine === 'gemini') {
      runGeminiStructuring(presetTranscript);
    } else {
      onToast(`Loaded ${presetRole} sample transcript.`, 'info');
    }
  };

  const handleVoiceNoteUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      onToast('Audio file exceeds 10 MB limit. Upload a shorter WhatsApp voice note.', 'error');
      e.target.value = '';
      return;
    }

    if (isListening) stopListening();
    stopSpeakingAloud();
    setIsSpeaking(false);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const extMimeMap: Record<string, string> = {
      mp3: 'audio/mp3',
      wav: 'audio/wav',
      m4a: 'audio/mp4',
      mp4: 'audio/mp4',
      ogg: 'audio/ogg',
      opus: 'audio/ogg',
      webm: 'audio/webm',
      aac: 'audio/aac',
      flac: 'audio/flac',
    };
    const mimeType =
      file.type && file.type.startsWith('audio/')
        ? file.type
        : extMimeMap[ext] || 'audio/mp3';

    setIsTranscribingAudio(true);
    setUploadedFileName(file.name);
    setAiError(null);
    setStatus('Transcribing voice note...');

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read audio file.'));
        reader.readAsDataURL(file);
      });

      const base64Idx = dataUrl.indexOf(',');
      const audioBase64 = base64Idx >= 0 ? dataUrl.slice(base64Idx + 1) : dataUrl;

      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64, mimeType, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice note transcription failed.');
      }

      const transcript = typeof data.transcript === 'string' ? data.transcript.trim() : '';
      if (!transcript) {
        throw new Error('No speech was detected in the uploaded voice note.');
      }

      setRawTranscript(transcript);
      setInterimTranscript('');
      setSummaryEditedManually(false);

      if (engine === 'gemini') {
        await runGeminiStructuring(transcript);
      } else {
        setStatus('Structured');
      }
      onToast('Voice note transcribed and normalized.', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to transcribe uploaded audio file.';
      setAiError(msg);
      setStatus('Ready');
      onToast(msg, 'error');
    } finally {
      setIsTranscribingAudio(false);
      e.target.value = '';
    }
  };

  const handleOpenQuickAdd = () => {
    const selected = window.getSelection()?.toString().trim() || '';
    if (selected && selected.length <= 60) {
      setQuickAlias(selected.toLowerCase());
    }
    setQuickCategory(isClinic ? 'Medication' : 'Warehouse Zone');
    setShowQuickAdd(true);
  };

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const aliasList = quickAlias
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!quickCanonical.trim() || aliasList.length === 0) {
      onToast('Enter both the spoken phrase and its canonical form.', 'error');
      return;
    }

    setIsSavingTerm(true);
    try {
      await onQuickAddTerm({
        canonical: quickCanonical.trim(),
        category: quickCategory,
        mode,
        aliases: aliasList,
      });
      setQuickAlias('');
      setQuickCanonical('');
      setShowQuickAdd(false);
      onToast(
        `Added "${quickCanonical.trim()}" — now live across all ${roles.length} ${
          isClinic ? 'clinic' : 'warehouse'
        } seats.`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save term.', 'error');
    } finally {
      setIsSavingTerm(false);
    }
  };

  const accentPrimaryBg = isClinic
    ? 'bg-teal-700 hover:bg-teal-800'
    : 'bg-amber-600 hover:bg-amber-700';
  const accentText = isClinic ? 'text-teal-700' : 'text-amber-700';
  const accentHighlight = isClinic
    ? 'bg-teal-50 text-teal-900 border-b border-teal-400'
    : 'bg-amber-50 text-amber-900 border-b border-amber-400';

  const whatsappHref = summaryText.trim()
    ? `https://wa.me/?text=${encodeURIComponent(summaryText)}`
    : undefined;

  return (
    <div className="space-y-8">
      {/* Portal Seat Bar & Structuring Engine */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Active Team Seat
          </span>
          <div
            role="tablist"
            aria-label="Active team role seat"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            {roles.map((r) => {
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onRoleChange(r);
                    onToast(`Switched active seat to ${r}. Shared dictionary synced.`, 'info');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? isClinic
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'bg-white text-amber-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
          <span className="hidden xl:inline text-xs text-slate-400">
            Shared dictionary ({terms.length} terms · {snippets.length} snippets)
          </span>
        </div>

        {/* Structuring Engine Toggle */}
        <div className="flex items-center gap-2.5">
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
              Gemini AI{geminiAvailable === false ? ' (Key needed)' : ''}
            </button>
          </div>
        </div>
      </section>

      {/* STEP 1: Hero Voice Capture Zone + Hands-Free Voice Commands */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              01. Voice Capture &amp; Hands-Free Commands
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Hold for push-to-talk or tap to toggle continuous listening. Say hands-free commands anytime while speaking.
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
              <div>
                <label
                  htmlFor="locale-select"
                  className="block text-[11px] font-medium text-slate-500 mb-1.5"
                >
                  Spoken Language / Accent
                </label>
                <select
                  id="locale-select"
                  value={speechLocale}
                  onChange={(e) => {
                    if (isListening) stopListening();
                    setSpeechLocale(e.target.value);
                  }}
                  className="w-full text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-400 cursor-pointer"
                >
                  {SPEECH_LOCALES.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onPointerDown={handleMicPointerDown}
                onPointerUp={handleMicPointerUp}
                onPointerLeave={() => {
                  if (isHoldCaptureRef.current && holdStartRef.current !== null) {
                    const heldMs = Date.now() - holdStartRef.current;
                    if (heldMs >= 380) stopListening();
                    holdStartRef.current = null;
                    isHoldCaptureRef.current = false;
                  }
                }}
                className={`w-full py-5 px-5 rounded-xl text-white font-medium transition-colors flex flex-col items-center justify-center gap-2.5 select-none cursor-pointer ${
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
                  {isListening ? 'Stop Listening' : 'Hold or Tap to Speak'}
                </span>
                <span className="text-xs text-white/80">
                  {isListening ? `Listening (${speechLocale})` : 'Push-to-talk or Space / Alt+V'}
                </span>
              </button>

              {/* Live Waveform Visualizer (active only when recording) */}
              <div
                aria-label="Microphone audio level"
                className="h-9 flex items-center justify-center gap-1.5 px-3"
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
                      isListening ? { animationDelay: `${(idx % 5) * 110}ms` } : undefined
                    }
                  />
                ))}
              </div>

              {/* Voice Note Upload (WhatsApp / Field Audio) */}
              <div className="space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac"
                  onChange={handleVoiceNoteUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isTranscribingAudio}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  {isTranscribingAudio
                    ? 'Transcribing voice note...'
                    : 'Upload Voice Note (.mp3 / .wav / .m4a)'}
                </button>
                {uploadedFileName && (
                  <p className="text-[11px] text-slate-500 truncate text-center">
                    Audio: {uploadedFileName}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <p className="text-xs font-medium text-slate-600">
                One-click {isClinic ? 'clinic' : 'warehouse'} voice samples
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
                    {isStructuringAI ? 'Structuring...' : 'Run Gemini AI'}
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
                  ? 'Start speaking or paste Wispr Flow dictation here... e.g. "Patient complaining of tez bukhar since two days start Para 650 twice daily after food order Dengue NS1 and apply viral protocol"'
                  : 'Start speaking or paste Wispr Flow dictation here... e.g. "Walkthrough at bay char 14 units of sku 902 damaged maal kam hai by 6 boxes forklift 2 hydraulic leak spotted also gadi late hai from Bhiwandi hub"'
              }
              className="flex-1 w-full rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 leading-relaxed placeholder:text-slate-400 focus:outline-none focus:border-slate-400 resize-y"
            />

            {/* Hands-free Voice Commands Reference Strip */}
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Hands-free voice commands:{' '}
                <span className="font-mono text-slate-700">&ldquo;Vault save log&rdquo;</span> ·{' '}
                <span className="font-mono text-slate-700">&ldquo;Vault copy WhatsApp&rdquo;</span> ·{' '}
                <span className="font-mono text-slate-700">&ldquo;Vault Hindi&rdquo;</span> ·{' '}
                <span className="font-mono text-slate-700">&ldquo;Vault read aloud&rdquo;</span> ·{' '}
                <span className="font-mono text-slate-700">&ldquo;Vault clear&rdquo;</span>
              </span>
              {lastVoiceCommand && (
                <span className={`font-medium ${accentText}`}>
                  Executed: {lastVoiceCommand}
                </span>
              )}
            </div>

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

      {/* STEP 2: Team Dictionary & Snippet Normalization + Inline Quick Add */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              02. Shared {isClinic ? 'Clinic' : 'Operations'} Dictionary Normalization
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Regional phrases and domain jargon normalized live. Highlight any unrecognized phrase and add it inline—it updates immediately for every role seat.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className={`font-mono font-medium tabular-nums ${accentText}`}>
              {normalization.matches.length}{' '}
              {normalization.matches.length === 1 ? 'term matched' : 'terms matched'}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <button
              type="button"
              onClick={handleOpenQuickAdd}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Spoken Term
            </button>
            <button
              type="button"
              onClick={onOpenDictionary}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Full Library
            </button>
          </div>
        </div>

        {/* Inline Quick-Add Term Bar */}
        {showQuickAdd && (
          <form
            onSubmit={handleQuickAddSubmit}
            className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                Add to Shared {isClinic ? 'Clinic' : 'Warehouse'} Dictionary (syncs to all{' '}
                {roles.length} seats)
              </p>
              <button
                type="button"
                onClick={() => setShowQuickAdd(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close quick add"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={quickAlias}
                onChange={(e) => setQuickAlias(e.target.value)}
                placeholder={
                  isClinic ? 'Spoken phrase (e.g. sir dard)' : 'Spoken phrase (e.g. gate teen)'
                }
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              />
              <input
                type="text"
                required
                maxLength={120}
                value={quickCanonical}
                onChange={(e) => setQuickCanonical(e.target.value)}
                placeholder={
                  isClinic
                    ? 'Canonical term (e.g. Headache / Migraine)'
                    : 'Canonical term (e.g. Dispatch Gate-03)'
                }
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              />
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value as DictionaryCategory)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              >
                {portalCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={isSavingTerm}
                className={`px-4 py-2 text-xs font-medium text-white rounded-lg disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap ${accentPrimaryBg}`}
              >
                {isSavingTerm ? 'Adding...' : 'Save & Normalize Live'}
              </button>
            </div>
          </form>
        )}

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
                        <td className="py-2.5 pr-4 font-medium text-slate-900">{m.canonical}</td>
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
            Normalized text and matched Hinglish/jargon mappings will appear here as soon as you speak or load a sample transcript.
          </p>
        )}
      </section>

      {/* STEP 3: Structured Fields, Real-Time Red-Flag Guardrails & Vernacular WhatsApp Export */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              03. Structured Record, Guardrails &amp; Vernacular Export
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Logged under <span className="font-medium text-slate-700">{role}</span> · Translate
              and play audio readback for{' '}
              {isClinic ? 'patients on WhatsApp' : 'shift teams and drivers'}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyStructuredLog}
              disabled={!combinedRaw.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedTarget === 'log' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ClipboardCopy className="w-3.5 h-3.5" />
              )}
              Copy Log
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              disabled={!summaryText.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedTarget === 'summary' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <MessageSquareText className="w-3.5 h-3.5" />
              )}
              {isClinic ? 'Copy WhatsApp' : 'Copy Handover'}
            </button>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open in WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={handleExportJson}
              disabled={!combinedRaw.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={() => {
                if (hasP1Alert && !isVerified) {
                  onToast(
                    isClinic
                      ? 'Confirm clinician review below before printing a P1-flagged Rx slip.'
                      : 'Confirm supervisor verification below before printing a P1-flagged incident slip.',
                    'error'
                  );
                  return;
                }
                setShowPrintModal(true);
              }}
              disabled={!combinedRaw.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {isClinic ? 'Print Rx PDF' : 'Print Incident PDF'}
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

        {/* Patient Ref / GRN Continuity Strip + Verification Gate */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div className="lg:col-span-6 space-y-1.5">
            <label htmlFor="record-ref-input" className="block text-xs font-medium text-slate-700">
              {isClinic
                ? 'Patient Ref / OPD Token (links repeat visits)'
                : 'GRN / Shipment / Vehicle ID (links shift handoffs)'}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="record-ref-input"
                type="text"
                list="recent-record-refs"
                maxLength={100}
                value={recordRef}
                onChange={(e) => {
                  setRecordRefEditedManually(true);
                  setRecordRef(e.target.value);
                  setSummaryEditedManually(false);
                }}
                placeholder={
                  isClinic
                    ? 'e.g. OPD-1042 · Ramesh K.'
                    : 'e.g. GRN-8821 · MH-04-DK-4412'
                }
                className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
              />
              <datalist id="recent-record-refs">
                {uniqueRecentRefs.map((ref) => (
                  <option key={ref} value={ref} />
                ))}
              </datalist>
            </div>
            {matchingPriorLogs.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <History className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>
                  {matchingPriorLogs.length}{' '}
                  {matchingPriorLogs.length === 1 ? 'prior record' : 'prior records'} on file for{' '}
                  <span className="font-mono font-medium text-slate-900">{recordRef.trim()}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenLogs(recordRef.trim())}
                  className={`font-medium underline cursor-pointer whitespace-nowrap ${accentText}`}
                >
                  View timeline
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 lg:border-l lg:border-slate-200 lg:pl-4">
            <label
              className={`flex items-start gap-2.5 text-xs cursor-pointer select-none ${
                hasP1Alert && !isVerified ? 'text-red-900 font-medium' : 'text-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={isVerified}
                onChange={(e) => setIsVerified(e.target.checked)}
                disabled={!combinedRaw.trim()}
                className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-0 cursor-pointer"
              />
              <span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  {isClinic ? 'Clinician Review Sign-Off' : 'Supervisor Safety Verification'}
                </span>
                <span className="block mt-0.5 text-slate-600 font-normal">
                  {isClinic
                    ? 'I have verified extracted dosages, vitals, and negation-checked precautions prior to dispensing.'
                    : 'I have verified SKU counts, manifest variance, and safety lockout status prior to sign-off.'}
                  {hasP1Alert && !isVerified ? ' (Required for P1 records)' : ''}
                </span>
              </span>
            </label>
          </div>
        </div>

        {/* Real-Time Clinical & Safety Red-Flag Guardrails */}
        {redFlags.length > 0 && (
          <div className="mt-5 space-y-2.5" role="region" aria-label="Safety and clinical alerts">
            {redFlags.map((alert) => {
              const isP1 = alert.severity === 'P1';
              return (
                <div
                  key={alert.id}
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isP1
                      ? 'bg-red-50/80 border-red-200 text-red-950'
                      : 'bg-amber-50/80 border-amber-200 text-amber-950'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isP1 ? 'text-red-600' : 'text-amber-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">
                        <span>{alert.severityLabel}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{alert.title}</span>
                      </p>
                      <p className="mt-1 text-xs opacity-90 leading-relaxed">{alert.guidance}</p>
                    </div>
                  </div>
                  {alert.escalationMessage && (
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(alert.escalationMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                        isP1
                          ? 'bg-red-700 text-white border-red-700 hover:bg-red-800'
                          : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Escalate via WhatsApp
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}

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

          {/* Vernacular Ready-to-Share Summary + Audio Readback */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label htmlFor="summary-preview" className="text-xs font-medium text-slate-700">
                {isClinic ? 'Patient WhatsApp Summary' : 'Shift Handover Note (WMS / Ops Chat)'}
              </label>

              <button
                type="button"
                onClick={handleToggleAudioReadback}
                disabled={!summaryText.trim()}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                  isSpeaking
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {isGeneratingAudio ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Generating Audio...
                  </>
                ) : isSpeaking ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Play Audio
                  </>
                )}
              </button>
            </div>

            {/* One-Click Vernacular Language Bar */}
            <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <Languages className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
                {SUMMARY_LANGUAGES.map((lang) => {
                  const active = summaryLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      disabled={isTranslating}
                      onClick={() => handleSelectSummaryLanguage(lang.code)}
                      className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang.nativeLabel}
                    </button>
                  );
                })}
              </div>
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
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                {isTranslating
                  ? 'Translating with Gemini AI...'
                  : 'Shortcut: Ctrl/Cmd + Shift + C to copy structured record.'}
              </span>
              {summaryEditedManually && !isTranslating && (
                <button
                  type="button"
                  onClick={() => {
                    setSummaryEditedManually(false);
                    setSummaryText(
                      formatLocalizedSummaryLocal(
                        mode,
                        fields,
                        role,
                        authorName,
                        summaryLang,
                        recordRef
                      )
                    );
                  }}
                  className="text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
                >
                  Re-sync
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Shared Portal Recent Logs Feed */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recent {isClinic ? 'Clinic Consultations' : 'Warehouse Shift Logs'} Across Seats
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Saved logs from all roles in your {isClinic ? 'Clinic' : 'Field Ops'} portal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenLogs()}
            className="text-xs font-medium text-slate-700 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
          >
            View all &amp; Shift Digest ({recentLogs.length})
          </button>
        </div>

        {recentLogs.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No {isClinic ? 'consultation' : 'shift'} logs saved yet. Capture a note above and save it to test cross-role handoffs.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {recentLogs.slice(0, 4).map((log) => (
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
                    {log.recordRef ? `${log.recordRef} · ` : ''}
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

      {showPrintModal && (
        <PrintableSlipModal
          mode={mode}
          role={role}
          authorName={authorName}
          recordRef={recordRef}
          verifiedByAuthor={isVerified}
          fields={fields}
          summaryText={summaryText}
          redFlags={redFlags}
          onClose={() => setShowPrintModal(false)}
        />
      )}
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
