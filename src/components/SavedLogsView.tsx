import { useMemo, useState } from 'react';
import { ArrowUpRight, ClipboardCopy, Search, Trash2 } from 'lucide-react';
import { ClinicFields, FieldOpsFields, VoiceLog, WorkspaceMode } from '../types/voicevault';

interface SavedLogsViewProps {
  logs: VoiceLog[];
  onLoadIntoWorkspace: (log: VoiceLog) => void;
  onDeleteLog: (logId: string) => Promise<void>;
  onGoToWorkspace: () => void;
  onToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function SavedLogsView({
  logs,
  onLoadIntoWorkspace,
  onDeleteLog,
  onGoToWorkspace,
  onToast,
}: SavedLogsViewProps) {
  const [modeFilter, setModeFilter] = useState<'all' | WorkspaceMode>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (modeFilter !== 'all' && log.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        log.rawTranscript.toLowerCase().includes(q) ||
        log.normalizedTranscript.toLowerCase().includes(q) ||
        log.summaryText.toLowerCase().includes(q) ||
        log.role.toLowerCase().includes(q)
      );
    });
  }, [logs, modeFilter, search]);

  const activeLog = useMemo(() => {
    if (filteredLogs.length === 0) return null;
    return filteredLogs.find((l) => l.id === selectedId) || filteredLogs[0];
  }, [filteredLogs, selectedId]);

  const copySummary = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('Summary copied to clipboard.', 'success');
    } catch {
      onToast('Clipboard access failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
          {(['all', 'clinic', 'field'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                modeFilter === m
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m === 'all'
                ? `All Logs (${logs.length})`
                : m === 'clinic'
                  ? 'Clinic Notes'
                  : 'Field Ops Logs'}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved transcripts or summaries..."
            className="pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 w-64"
          />
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            {logs.length === 0 ? 'No saved logs yet' : 'No logs match your filter'}
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {logs.length === 0
              ? 'Capture your first consultation or warehouse inspection by voice to build your private searchable archive.'
              : 'Try clearing your search query or switching workspace modes.'}
          </p>
          <button
            type="button"
            onClick={onGoToWorkspace}
            className="mt-5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Open Voice Capture
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left list */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {filteredLogs.map((log) => {
              const isSelected = activeLog?.id === log.id;
              const headline =
                log.mode === 'clinic'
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
                        log.mode === 'clinic'
                          ? 'text-teal-700 font-medium'
                          : 'text-amber-700 font-medium'
                      }
                    >
                      {log.mode === 'clinic' ? 'Clinic' : 'Field Ops'} · {log.role}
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
                    {log.wordCount} words · {log.matchedTermsCount} dictionary matches ·{' '}
                    {log.engine === 'gemini' ? 'Gemini AI' : 'Local Parser'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right detail pane */}
          {activeLog && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {activeLog.mode === 'clinic' ? 'Outpatient Clinic' : 'Warehouse & Field Ops'} ·{' '}
                    {activeLog.role} · {activeLog.wordCount} words · {activeLog.matchedTermsCount} matches
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                    {activeLog.mode === 'clinic'
                      ? (activeLog.fields as ClinicFields).chiefComplaint || 'Consultation Record'
                      : (activeLog.fields as FieldOpsFields).zoneFacility || 'Field Inspection Record'}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copySummary(activeLog.summaryText)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    Copy Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadIntoWorkspace(activeLog)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Load in Editor
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteLog(activeLog.id);
                      onToast('Log deleted from your archive.', 'info');
                    }}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Delete log"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Structured Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeLog.mode === 'clinic' ? (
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
                    {activeLog.mode === 'clinic'
                      ? 'Patient WhatsApp Summary'
                      : 'Shift Handover Note'}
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
