import { SummaryLanguageCode } from './vernacularSummary';

export type VoiceCommandAction =
  | { type: 'save_log' }
  | { type: 'copy_summary' }
  | { type: 'copy_log' }
  | { type: 'clear' }
  | { type: 'read_aloud' }
  | { type: 'set_language'; lang: SummaryLanguageCode; label: string };

export interface VoiceCommandMatch {
  action: VoiceCommandAction;
  label: string;
  cleanedChunk: string;
}

const COMMAND_PATTERNS: Array<{
  regex: RegExp;
  action: VoiceCommandAction;
  label: string;
}> = [
  {
    regex: /\b(?:voice\s*)?vault\s+(?:save\s+log|save\s+note|save\s+record|save)\b[.!?]*/i,
    action: { type: 'save_log' },
    label: 'Save Log',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:copy\s+whatsapp|copy\s+summary|copy\s+handover)\b[.!?]*/i,
    action: { type: 'copy_summary' },
    label: 'Copy Summary',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+copy\s+log\b[.!?]*/i,
    action: { type: 'copy_log' },
    label: 'Copy Structured Log',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:clear|reset)\b[.!?]*/i,
    action: { type: 'clear' },
    label: 'Clear Transcript',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:read\s+aloud|play\s+audio|speak\s+summary)\b[.!?]*/i,
    action: { type: 'read_aloud' },
    label: 'Read Summary Aloud',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:translate\s+)?hindi\b[.!?]*/i,
    action: { type: 'set_language', lang: 'hi', label: 'Hindi' },
    label: 'Translate Summary to Hindi',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:translate\s+)?kannada\b[.!?]*/i,
    action: { type: 'set_language', lang: 'kn', label: 'Kannada' },
    label: 'Translate Summary to Kannada',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:translate\s+)?tamil\b[.!?]*/i,
    action: { type: 'set_language', lang: 'ta', label: 'Tamil' },
    label: 'Translate Summary to Tamil',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:translate\s+)?telugu\b[.!?]*/i,
    action: { type: 'set_language', lang: 'te', label: 'Telugu' },
    label: 'Translate Summary to Telugu',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:translate\s+)?marathi\b[.!?]*/i,
    action: { type: 'set_language', lang: 'mr', label: 'Marathi' },
    label: 'Translate Summary to Marathi',
  },
  {
    regex: /\b(?:voice\s*)?vault\s+(?:translate\s+)?english\b[.!?]*/i,
    action: { type: 'set_language', lang: 'en', label: 'English' },
    label: 'Switch Summary to English',
  },
];

export function detectVoiceCommand(spokenChunk: string): VoiceCommandMatch | null {
  for (const item of COMMAND_PATTERNS) {
    if (item.regex.test(spokenChunk)) {
      const cleanedChunk = spokenChunk.replace(item.regex, '').replace(/\s{2,}/g, ' ').trim();
      return {
        action: item.action,
        label: item.label,
        cleanedChunk,
      };
    }
  }
  return null;
}
