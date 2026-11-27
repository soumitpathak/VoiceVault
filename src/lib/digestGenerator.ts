import { ClinicFields, FieldOpsFields, VoiceLog, WorkspaceMode } from '../types/voicevault';
import { detectRedFlags } from './redFlagEngine';

export interface ShiftDigestResult {
  title: string;
  totalLogs: number;
  totalWords: number;
  totalMatches: number;
  p1Count: number;
  p2Count: number;
  seatBreakdown: Array<{ role: string; count: number; words: number }>;
  digestText: string;
}

export function generatePortalDigest(
  mode: WorkspaceMode,
  logs: VoiceLog[]
): ShiftDigestResult {
  const isClinic = mode === 'clinic';
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const seatMap = new Map<string, { count: number; words: number }>();
  let totalWords = 0;
  let totalMatches = 0;
  let p1Count = 0;
  let p2Count = 0;

  const p1Items: string[] = [];
  const highlights: string[] = [];

  for (const log of logs) {
    totalWords += log.wordCount;
    totalMatches += log.matchedTermsCount;
    const seat = seatMap.get(log.role) ?? { count: 0, words: 0 };
    seat.count += 1;
    seat.words += log.wordCount;
    seatMap.set(log.role, seat);

    const flags = detectRedFlags(mode, log.normalizedTranscript, log.fields);
    for (const flag of flags) {
      if (flag.severity === 'P1') {
        p1Count++;
        const subject = isClinic
          ? (log.fields as ClinicFields).chiefComplaint
          : (log.fields as FieldOpsFields).zoneFacility;
        p1Items.push(`• [${flag.severityLabel}] ${flag.title} — ${subject || log.role}`);
      } else {
        p2Count++;
      }
    }

    if (isClinic) {
      const c = log.fields as ClinicFields;
      highlights.push(
        `• (${log.role}) ${c.chiefComplaint || 'Consultation'} | Rx: ${
          c.prescriptions || 'None'
        } | Labs: ${c.labOrders || 'None'}`
      );
    } else {
      const f = log.fields as FieldOpsFields;
      highlights.push(
        `• (${log.role}) ${f.zoneFacility || 'Floor'} | Damage/Stock: ${
          f.damagedSkus || 'None'
        } | Dispatch: ${f.dispatchDelays || 'On schedule'}`
      );
    }
  }

  const seatBreakdown = Array.from(seatMap.entries()).map(([role, stats]) => ({
    role,
    count: stats.count,
    words: stats.words,
  }));

  const seatLine =
    seatBreakdown.length > 0
      ? seatBreakdown.map((s) => `${s.role}: ${s.count}`).join(' · ')
      : 'No logs recorded yet';

  const title = isClinic
    ? `End-of-Day OPD Digest · ${dateStr}`
    : `Multi-Seat Shift Handover Digest · ${dateStr}`;

  const lines = [
    `*${title}*`,
    `Records Logged: ${logs.length} | Spoken Words: ${totalWords} | Dictionary Matches: ${totalMatches}`,
    `Seats Contributing: ${seatLine}`,
    '',
    p1Items.length > 0
      ? `*Priority Escalations (${p1Items.length}):*\n${p1Items.join('\n')}`
      : isClinic
        ? '*Priority Clinical Alerts:* None active'
        : '*Priority Safety Escalations:* None active',
    '',
    isClinic ? '*Consultation Roll-Up:*' : '*Floor & Dispatch Roll-Up:*',
    ...(highlights.length > 0 ? highlights.slice(0, 12) : ['• No logs captured in this session yet.']),
  ];

  return {
    title,
    totalLogs: logs.length,
    totalWords,
    totalMatches,
    p1Count,
    p2Count,
    seatBreakdown,
    digestText: lines.join('\n'),
  };
}
