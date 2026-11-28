import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ClipboardCopy,
  ExternalLink,
  FileSpreadsheet,
  History,
  Printer,
  Search,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { generatePortalDigest } from '../lib/digestGenerator';
import { detectRedFlags } from '../lib/redFlagEngine';
import { speakSummaryAloud, stopSpeakingAloud } from '../lib/vernacularSummary';
import { ClinicFields, FieldOpsFields, VoiceLog, WorkspaceMode } from '../types/voicevault';
import { PrintableSlipModal } from './PrintableSlipModal';

interface SavedLogsViewProps {
  activeMode: WorkspaceMode;
  activeRole: string;
  authorName: string;
  logs: VoiceLog[];
  initialRefFilter?: string | null;
  onClearInitialRefFilter?: () => void;
  onLoadIntoWorkspace: (log: VoiceLog) => void;
  onDeleteLog: (logId: string) => Promise<void>;
  onGoToWorkspace: () => void;
  onToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function SavedLogsView({
  activeMode,
  activeRole,
  authorName,
  logs,
  initialRefFilter,
  onClearInitialRefFilter,
  onLoadIntoWorkspace,
  onDeleteLog,
  onGoToWorkspace,
  onToast,
}: SavedLogsViewProps) {
  const isClinic = activeMode === 'clinic';

  const [scopeFilter, setScopeFilter] = useState<'mine' | 'all'>(
    initialRefFilter ? 'all' : 'mine'
  );
  const [refFilter, setRefFilter] = useState<string>(initialRefFilter || '');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDigest, setShowDigest] = useState(false);
  const [isSpeakingDigest, setIsSpeakingDigest] = useState(false);
  const [printLog, setPrintLog] = useState<VoiceLog | null>(null);

  useEffect(() => {
    setScopeFilter('mine');
    setRefFilter('');
    setSearch('');
    setShowDigest(false);
    setSelectedId(null);
  }, [activeMode, activeRole]);

  useEffect(() => {
    if (initialRefFilter) {
      setScopeFilter('all');
      setRefFilter(initialRefFilter);
      onClearInitialRefFilter?.();
    }
  }, [initialRefFilter, onClearInitialRefFilter]);

  useEffect(() => {
    return () => {
      stopSpeakingAloud();
    };
  }, []);

  const myLogsCount = useMemo(
    () => logs.filter((l) => l.role === activeRole).length,
    [logs, activeRole]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rf = refFilter.trim().toLowerCase();
    return logs.filter((log) => {
      if (scopeFilter === 'mine' && log.role !== activeRole) return false;
      if (rf && (log.recordRef || '').trim().toLowerCase() !== rf) return false;
      if (!q) return true;
      return (
        (log.recordRef || '').toLowerCase().includes(q) ||
        log.rawTranscript.toLowerCase().includes(q) ||
        log.normalizedTranscript.toLowerCase().includes(q) ||
        log.summaryText.toLowerCase().includes(q) ||
        log.role.toLowerCase().includes(q)
      );
    });
  }, [logs, scopeFilter, activeRole, refFilter, search]);

  const activeLog = useMemo(() => {
    if (filteredLogs.length === 0) return null;
    return filteredLogs.find((l) => l.id === selectedId) || filteredLogs[0];
  }, [filteredLogs, selectedId]);

  const activeLogRefCount = useMemo(() => {
    const rf = (activeLog?.recordRef || '').trim().toLowerCase();
    if (!rf) return 0;
    return logs.filter((l) => (l.recordRef || '').trim().toLowerCase() === rf).length;
  }, [logs, activeLog]);

  const digest = useMemo(
    () => (showDigest ? generatePortalDigest(activeMode, logs) : null),
    [showDigest, activeMode, logs]
  );

  const copySummary = async (text: string, label = 'Summary') => {
    try {
      await navigator.clipboard.writeText(text);
      onToast(`${label} copied to clipboard.`, 'success');
    } catch {
      onToast('Clipboard access failed.', 'error');
    }
  };

  const handleToggleDigestAudio = () => {
    if (!digest) return;
    if (isSpeakingDigest) {
      stopSpeakingAloud();
      setIsSpeakingDigest(false);
      return;
    }
    speakSummaryAloud(
      digest.digestText,
      'en',
      () => setIsSpeakingDigest(true),
      () => setIsSpeakingDigest(false),
      (msg) => {
        setIsSpeakingDigest(false);
        onToast(msg, 'error');
      },
      { mode: activeMode }
    );
  };

  return (
    <div className="space-y-6">
      {/* Role Scope Bar + Multi-Role Shift / OPD Digest Button */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setScopeFilter('mine')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scopeFilter === 'mine'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Role ({activeRole}) · {myLogsCount}
          </button>
          <button
            type="button"
            onClick={() => setScopeFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scopeFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All {isClinic ? 'Clinic' : 'Warehouse'} Logs · {logs.length}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isClinic
                  ? 'Search patient ref, meds, symptoms...'
                  : 'Search GRN/vehicle, bays, SKUs...'
              }
              className="pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 w-56"
            />
          </div>

          <button
            type="button"
            disabled={logs.length === 0}
            onClick={() => {
              if (showDigest) {
                stopSpeakingAloud();
                setIsSpeakingDigest(false);
              }
              setShowDigest((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isClinic ? 'bg-teal-700 hover:bg-teal-800' : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {showDigest
              ? 'Hide Digest'
              : isClinic
                ? 'End-of-Day OPD Digest'
                : 'Shift Handover Digest'}
          </button>
        </div>
      </div>

      {/* Active Continuity Timeline Filter Strip */}
      {refFilter && (
        <div className="bg-white border border-slate-300 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <History className="w-4 h-4 text-slate-500 shrink-0" />
            <span>
              Showing {isClinic ? 'Patient Visit Timeline' : 'GRN / Shipment Timeline'} for{' '}
              <span className="font-mono font-semibold text-slate-900">{refFilter}</span> ·{' '}
              {filteredLogs.length} {filteredLogs.length === 1 ? 'record' : 'records'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRefFilter('')}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
          >
            Show all records
          </button>
        </div>
      )}

      {/* Multi-Seat Shift Handover / End-of-Day OPD Digest Panel */}
      {showDigest && digest && (
        <section className="bg-white border border-slate-300 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">{digest.title}</h2>
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {digest.totalLogs} records · {digest.totalWords} words · {digest.totalMatches}{' '}
                dictionary matches · {digest.p1Count} P1 alerts · {digest.p2Count} P2 flags
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleDigestAudio}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                {isSpeakingDigest ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-red-600" />
                    Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Read Digest
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => copySummary(digest.digestText, 'Digest')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                Copy Digest
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(digest.digestText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Share via WhatsApp
              </a>
              <button
                type="button"
                onClick={() => {
                  stopSpeakingAloud();
                  setIsSpeakingDigest(false);
                  setShowDigest(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close digest"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
            {digest.digestText}
          </pre>
        </section>
      )}

      {filteredLogs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            {logs.length === 0
              ? `No saved ${isClinic ? 'clinic consultations' : 'warehouse shift logs'} yet`
              : 'No logs match your filter'}
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {logs.length === 0
              ? `Capture your first ${
                  isClinic ? 'patient consultation' : 'floor walkthrough'
                } by voice to build your searchable portal archive.`
              : scopeFilter === 'mine'
                ? `No logs saved yet under ${activeRole}. Switch to "All ${
                    isClinic ? 'Clinic' : 'Warehouse'
                  } Logs" or capture a new voice note.`
                : 'Try clearing your search query or timeline filter.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {logs.length > 0 && scopeFilter === 'mine' && (
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className={`px-4 py-2 text-xs font-medium text-white rounded-lg transition-colors cursor-pointer ${
                  isClinic ? 'bg-teal-700 hover:bg-teal-800' : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                View All {isClinic ? 'Clinic' : 'Warehouse'} Logs ({logs.length})
              </button>
            )}
            <button
              type="button"
              onClick={onGoToWorkspace}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Open Voice Capture
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left list */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {filteredLogs.map((log) => {
              const isSelected = activeLog?.id === log.id;
              const headline = isClinic
                ? (log.fields as ClinicFields).chiefComplaint || log.rawTranscript
                : (log.fields as FieldOpsFields).zoneFacility || log.rawTranscript;

              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => setSelectedId(log.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={
                        isClinic ? 'text-teal-700 font-medium' : 'text-amber-700 font-medium'
                      }
                    >
                      {log.role}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                      {log.createdAt
                        ? log.createdAt.toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Saved'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-900 line-clamp-2">
                    {headline}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                    {log.recordRef ? `${log.recordRef} · ` : ''}
                    {log.wordCount} words · {log.matchedTermsCount} matches ·{' '}
                    {log.engine === 'gemini' ? 'Gemini AI' : 'Local Parser'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right detail pane */}
          {activeLog && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="space-y-4 pb-5 border-b border-slate-100">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {activeLog.recordRef ? `${activeLog.recordRef} · ` : ''}
                      {activeLog.role} · {activeLog.wordCount} words · {activeLog.matchedTermsCount}{' '}
                      matches
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 leading-snug">
                      {isClinic
                        ? (activeLog.fields as ClinicFields).chiefComplaint || 'Consultation Record'
                        : (activeLog.fields as FieldOpsFields).zoneFacility || 'Field Inspection Record'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteLog(activeLog.id);
                      onToast('Log deleted from your archive.', 'info');
                    }}
                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                    aria-label="Delete log"
                    title="Delete record"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeLog.recordRef && !refFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setScopeFilter('all');
                        setRefFilter(activeLog.recordRef || '');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      Timeline ({activeLogRefCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copySummary(activeLog.summaryText)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    Copy Summary
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(activeLog.summaryText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setPrintLog(activeLog)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadIntoWorkspace(activeLog)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Load in Editor
                  </button>
                </div>
              </div>

              {/* Structured Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {isClinic ? (
                  <>
                    <DetailBlock
                      label="Chief Complaint"
                      value={(activeLog.fields as ClinicFields).chiefComplaint}
                    />
                    <DetailBlock
                      label="Symptoms & Vitals"
                      value={(activeLog.fields as ClinicFields).symptoms}
                    />
                    <DetailBlock
                      label="Prescriptions"
                      value={(activeLog.fields as ClinicFields).prescriptions}
                    />
                    <DetailBlock
                      label="Lab Orders"
                      value={(activeLog.fields as ClinicFields).labOrders}
                    />
                    <div className="sm:col-span-2">
                      <DetailBlock
                        label="Follow-Up Advice"
                        value={(activeLog.fields as ClinicFields).followUpAdvice}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <DetailBlock
                      label="Zone / Facility"
                      value={(activeLog.fields as FieldOpsFields).zoneFacility}
                    />
                    <DetailBlock
                      label="Damaged SKUs"
                      value={(activeLog.fields as FieldOpsFields).damagedSkus}
                    />
                    <DetailBlock
                      label="Stock Discrepancies"
                      value={(activeLog.fields as FieldOpsFields).stockDiscrepancies}
                    />
                    <DetailBlock
                      label="Safety Hazards"
                      value={(activeLog.fields as FieldOpsFields).safetyHazards}
                    />
                    <DetailBlock
                      label="Equipment Checks"
                      value={(activeLog.fields as FieldOpsFields).equipmentChecks}
                    />
                    <DetailBlock
                      label="Dispatch Delays"
                      value={(activeLog.fields as FieldOpsFields).dispatchDelays}
                    />
                  </>
                )}
              </div>

              {/* Transcript & Summary */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Original Spoken Transcript</p>
                  <p className="mt-1 text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-lg">
                    {activeLog.rawTranscript}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {isClinic ? 'Patient WhatsApp Summary' : 'Shift Handover Note'}
                  </p>
                  <pre className="mt-1 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                    {activeLog.summaryText}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {printLog && (
        <PrintableSlipModal
          mode={activeMode}
          role={printLog.role}
          authorName={authorName}
          recordRef={printLog.recordRef}
          fields={printLog.fields}
          summaryText={printLog.summaryText}
          redFlags={detectRedFlags(activeMode, printLog.normalizedTranscript, printLog.fields)}
          timestamp={printLog.createdAt}
          referenceId={`${isClinic ? 'OPD' : 'OPS'}-${printLog.id.slice(-6).toUpperCase()}`}
          onClose={() => setPrintLog(null)}
        />
      )}
    </div>
  );
}

function DetailBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-sm text-slate-900 leading-relaxed">{value || '—'}</p>
    </div>
  );
}
