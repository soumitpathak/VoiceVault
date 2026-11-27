import { Download, Printer, X } from 'lucide-react';
import { RedFlagAlert } from '../lib/redFlagEngine';
import { ClinicFields, FieldOpsFields, StructuredFields, WorkspaceMode } from '../types/voicevault';

interface PrintableSlipModalProps {
  mode: WorkspaceMode;
  role: string;
  authorName: string;
  recordRef?: string;
  verifiedByAuthor?: boolean;
  fields: StructuredFields;
  summaryText: string;
  redFlags: RedFlagAlert[];
  timestamp?: Date | null;
  referenceId?: string;
  onClose: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function PrintableSlipModal({
  mode,
  role,
  authorName,
  recordRef,
  verifiedByAuthor,
  fields,
  summaryText,
  redFlags,
  timestamp,
  referenceId,
  onClose,
}: PrintableSlipModalProps) {
  const isClinic = mode === 'clinic';
  const cleanRecordRef = recordRef?.trim() || '';
  const docDate = (timestamp ?? new Date()).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const slipRef =
    referenceId ||
    `${isClinic ? 'OPD' : 'OPS'}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;

  const clinicFields = isClinic ? (fields as ClinicFields) : null;
  const fieldOpsFields = !isClinic ? (fields as FieldOpsFields) : null;

  const hasP1 = redFlags.some((f) => f.severity === 'P1');
  const hasP2 = redFlags.some((f) => f.severity === 'P2');
  const statusTag = hasP1
    ? isClinic
      ? 'P1 CLINICAL PRECAUTION'
      : 'P1 SAFETY LOCKOUT'
    : hasP2
      ? isClinic
        ? 'P2 VITALS WATCH'
        : 'P2 INVENTORY / SLA VARIANCE'
      : isClinic
        ? 'ROUTINE OUTPATIENT CONSULT'
        : 'STANDARD SHIFT INSPECTION';

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPrintableHtml = () => {
    const title = isClinic
      ? `VoiceVault Clinic Rx Slip - ${slipRef}`
      : `VoiceVault Warehouse Incident Slip - ${slipRef}`;

    const rowsHtml = isClinic
      ? `
        <div class="block"><h3>Chief Complaint</h3><p>${escapeHtml(clinicFields?.chiefComplaint || '—')}</p></div>
        <div class="block"><h3>Symptoms &amp; Vitals</h3><p>${escapeHtml(clinicFields?.symptoms || '—')}</p></div>
        <div class="block rx"><h3>Rx — Prescriptions &amp; Dosage</h3><p>${escapeHtml(clinicFields?.prescriptions || 'None prescribed')}</p></div>
        <div class="block"><h3>Diagnostic / Lab Orders</h3><p>${escapeHtml(clinicFields?.labOrders || 'None ordered')}</p></div>
        <div class="block"><h3>Follow-Up &amp; Care Advice</h3><p>${escapeHtml(clinicFields?.followUpAdvice || '—')}</p></div>
      `
      : `
        <div class="block"><h3>Zone / Facility</h3><p>${escapeHtml(fieldOpsFields?.zoneFacility || '—')}</p></div>
        <div class="block"><h3>Damaged SKUs</h3><p>${escapeHtml(fieldOpsFields?.damagedSkus || 'None reported')}</p></div>
        <div class="block"><h3>Stock Discrepancies (Manifest Variance)</h3><p>${escapeHtml(fieldOpsFields?.stockDiscrepancies || 'None')}</p></div>
        <div class="block rx"><h3>Safety Hazards</h3><p>${escapeHtml(fieldOpsFields?.safetyHazards || 'None flagged')}</p></div>
        <div class="block"><h3>Equipment Checks</h3><p>${escapeHtml(fieldOpsFields?.equipmentChecks || '—')}</p></div>
        <div class="block"><h3>Dispatch Delays / Status</h3><p>${escapeHtml(fieldOpsFields?.dispatchDelays || 'On schedule')}</p></div>
      `;

    const alertsHtml =
      redFlags.length > 0
        ? `<div class="alerts">${redFlags
            .map(
              (a) =>
                `<div class="alert"><strong>${escapeHtml(a.severityLabel)} · ${escapeHtml(
                  a.title
                )}</strong><p>${escapeHtml(a.guidance)}</p></div>`
            )
            .join('')}</div>`
        : '';

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 36px auto; max-width: 760px; line-height: 1.55; }
  header { border-bottom: 2px solid #0f172a; padding-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
  h1 { margin: 0; font-size: 22px; }
  .meta { font-size: 12px; color: #475569; text-align: right; font-family: ui-monospace, monospace; }
  .status { margin-top: 14px; font-size: 12px; font-weight: 600; font-family: ui-monospace, monospace; color: ${
    hasP1 ? '#b91c1c' : '#0f766e'
  }; }
  .alerts { margin-top: 16px; }
  .alert { border: 1px solid #fecaca; background: #fef2f2; padding: 10px 14px; border-radius: 6px; margin-bottom: 8px; font-size: 13px; }
  .alert p { margin: 4px 0 0; }
  .block { margin-top: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; }
  .block.rx { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; }
  h3 { margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; }
  p { margin: 0; font-size: 14px; white-space: pre-wrap; }
  pre { background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 6px; font-size: 12px; white-space: pre-wrap; font-family: ui-monospace, monospace; }
  footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>${isClinic ? 'VoiceVault Clinic — Outpatient Rx & Summary' : 'VoiceVault Field Ops — Inspection & Incident Slip'}</h1>
      <div style="font-size:13px;color:#475569;margin-top:4px;">${escapeHtml(authorName)} (${escapeHtml(role)})${
        cleanRecordRef
          ? ` · <strong>${isClinic ? 'Patient Ref' : 'GRN / Shipment'}: ${escapeHtml(cleanRecordRef)}</strong>`
          : ''
      }</div>
    </div>
    <div class="meta">Ref: ${escapeHtml(slipRef)}<br/>${escapeHtml(docDate)}</div>
  </header>
  <div class="status">${escapeHtml(statusTag)}</div>
  ${alertsHtml}
  ${rowsHtml}
  ${
    summaryText.trim()
      ? `<div class="block"><h3>${
          isClinic ? 'Patient Care Summary (WhatsApp)' : 'Shift Handover Note'
        }</h3><pre>${escapeHtml(summaryText)}</pre></div>`
      : ''
  }
  <footer>
    <span>${
      isClinic
        ? 'Voice-assisted draft · Clinician review and signature required prior to dispensing'
        : 'Voice-assisted floor slip · Supervisor verification required prior to POD sign-off'
    }${verifiedByAuthor ? ' · Reviewed in-app' : ''}</span>
    <span>Signature: ___________________________</span>
  </footer>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slipRef.toLowerCase()}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto print:static print:p-0 print:bg-white"
      role="dialog"
      aria-modal="true"
      aria-label={isClinic ? 'Printable Clinic Prescription Slip' : 'Printable Warehouse Incident Slip'}
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden print:max-h-none print:border-none print:rounded-none">
        {/* Modal Action Header (hidden in print) */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              {isClinic
                ? 'Printable Outpatient Prescription (Rx) & Summary Slip'
                : 'Printable GRN Discrepancy & Shift Incident Slip'}
            </h2>
            <p className="text-xs text-slate-500">
              Print directly or choose &ldquo;Save as PDF&rdquo; in your browser print dialog.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPrintableHtml}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Save Slip (.html)
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white rounded-lg whitespace-nowrap cursor-pointer ${
                isClinic ? 'bg-teal-700 hover:bg-teal-800' : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="p-6 sm:p-8 overflow-y-auto print:overflow-visible print:p-0">
          <article id="printable-slip-document" className="bg-white text-slate-900 space-y-6">
            {/* Letterhead */}
            <div className="pb-5 border-b-2 border-slate-900 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p
                  className={`text-xs font-semibold ${
                    isClinic ? 'text-teal-700' : 'text-amber-700'
                  }`}
                >
                  {isClinic
                    ? 'VOICEVAULT CLINIC · OUTPATIENT CONSULTATION & Rx'
                    : 'VOICEVAULT FIELD OPS · INSPECTION & INCIDENT REPORT'}
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
                  {isClinic ? 'Outpatient Clinical Record' : 'Warehouse Floor & Shift Slip'}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  Attending / Logged by: <span className="font-semibold text-slate-900">{authorName}</span> · {role}
                </p>
                {cleanRecordRef && (
                  <p className="mt-1 text-xs text-slate-700 font-mono">
                    {isClinic ? 'Patient Ref / Token:' : 'GRN / Shipment Ref:'}{' '}
                    <span className="font-semibold text-slate-900">{cleanRecordRef}</span>
                  </p>
                )}
              </div>
              <div className="text-left sm:text-right font-mono text-xs text-slate-600 tabular-nums space-y-0.5">
                <p className="font-semibold text-slate-900">Ref: {slipRef}</p>
                <p>{docDate} IST</p>
                <p className={hasP1 ? 'text-red-700 font-semibold' : 'text-slate-600'}>
                  {statusTag}
                </p>
              </div>
            </div>

            {/* Active Red-Flag Precautions */}
            {redFlags.length > 0 && (
              <div className="space-y-2">
                {redFlags.map((flag) => (
                  <div
                    key={flag.id}
                    className={`p-3.5 rounded-lg border text-xs ${
                      flag.severity === 'P1'
                        ? 'bg-red-50 border-red-200 text-red-950'
                        : 'bg-amber-50 border-amber-200 text-amber-950'
                    }`}
                  >
                    <p className="font-semibold">
                      {flag.severityLabel} · {flag.title}
                    </p>
                    <p className="mt-0.5 opacity-90">{flag.guidance}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Structured Content */}
            {isClinic && clinicFields ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200">
                  <SlipField label="Chief Complaint" value={clinicFields.chiefComplaint} />
                  <SlipField label="Symptoms & Vitals" value={clinicFields.symptoms} />
                </div>

                {/* Rx Box */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-300">
                  <p className="font-display text-sm font-bold text-slate-900">
                    Rx · Prescriptions &amp; Dosage
                  </p>
                  <p className="mt-2 text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
                    {clinicFields.prescriptions || 'None prescribed'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <SlipField label="Diagnostic / Lab Orders" value={clinicFields.labOrders} />
                  <SlipField label="Follow-Up & Care Advice" value={clinicFields.followUpAdvice} />
                </div>
              </div>
            ) : (
              fieldOpsFields && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200">
                    <SlipField label="Zone / Facility" value={fieldOpsFields.zoneFacility} />
                    <SlipField label="Dispatch Delays / Status" value={fieldOpsFields.dispatchDelays} />
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-300">
                    <p className="font-display text-sm font-bold text-slate-900">
                      Safety Hazards &amp; Equipment Lockout Status
                    </p>
                    <p className="mt-2 text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
                      {fieldOpsFields.safetyHazards || 'No active safety hazards flagged'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <SlipField label="Damaged SKUs" value={fieldOpsFields.damagedSkus} />
                    <SlipField
                      label="Stock Discrepancies (Manifest Variance)"
                      value={fieldOpsFields.stockDiscrepancies}
                    />
                    <div className="sm:col-span-2">
                      <SlipField label="Equipment Checks" value={fieldOpsFields.equipmentChecks} />
                    </div>
                  </div>
                </div>
              )
            )}

            {/* Vernacular / Formatted Summary Block */}
            {summaryText.trim() && (
              <div className="pt-4 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-500">
                  {isClinic ? 'Patient-Ready Care Summary' : 'Shift Handover Note'}
                </p>
                <pre className="mt-2 p-3.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {summaryText}
                </pre>
              </div>
            )}

            {/* Sign-off Footer */}
            <div className="pt-8 mt-6 border-t border-slate-300 flex flex-wrap items-end justify-between gap-6 text-xs text-slate-500">
              <div className="max-w-md">
                <p className="font-medium text-slate-700">
                  VoiceVault Bharat{verifiedByAuthor ? ' · Reviewed in-app' : ''}
                </p>
                <p className="mt-0.5">
                  {isClinic
                    ? 'Voice-assisted documentation draft — clinician verification and signature required prior to dispensing or patient release.'
                    : 'Voice-assisted floor inspection record — supervisor verification required prior to carrier POD sign-off.'}
                </p>
              </div>
              <div className="text-right">
                <div className="w-48 border-b border-slate-400 mb-1.5" />
                <p>
                  {isClinic
                    ? `${authorName} (${role}) Signature`
                    : `${authorName} (${role}) / Receiving Sign-Off`}
                </p>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

function SlipField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
        {value || '—'}
      </p>
    </div>
  );
}
