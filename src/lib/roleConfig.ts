import { WorkspaceMode } from '../types/voicevault';

export interface RoleWorkflowConfig {
  role: string;
  mode: WorkspaceMode;
  printButtonLabel: string;
  saveButtonLabel: string;
  slipBannerLabel: string;
  slipTitle: string;
  slipModalTitle: string;
  slipDisclaimer: string;
  verificationTitle: string;
  verificationDescription: string;
  capturePlaceholder: string;
  summaryBoxLabel: string;
  copySummaryLabel: string;
  showRxCalloutWhenEmpty: boolean;
}

const ROLE_CONFIGS: Record<string, RoleWorkflowConfig> = {
  Doctor: {
    role: 'Doctor',
    mode: 'clinic',
    printButtonLabel: 'Print Rx PDF',
    saveButtonLabel: 'Save to Clinic Log',
    slipBannerLabel: 'VOICEVAULT CLINIC · OUTPATIENT CONSULTATION & Rx',
    slipTitle: 'Outpatient Clinical Record & Rx',
    slipModalTitle: 'Printable Outpatient Prescription (Rx) & Summary Slip',
    slipDisclaimer:
      'Voice-assisted clinical draft — attending doctor review and signature required prior to dispensing.',
    verificationTitle: 'Clinician Review Sign-Off',
    verificationDescription:
      'I have verified extracted dosages, vitals, and negation-checked clinical precautions prior to dispensing.',
    capturePlaceholder:
      'Start speaking or paste Wispr Flow dictation... e.g. "OPD-1042 patient complaining of tez bukhar since two days, start Para 650 twice daily after food, order Dengue NS1 and apply viral protocol"',
    summaryBoxLabel: 'Patient WhatsApp Summary',
    copySummaryLabel: 'Copy WhatsApp',
    showRxCalloutWhenEmpty: true,
  },
  Nurse: {
    role: 'Nurse',
    mode: 'clinic',
    printButtonLabel: 'Print Triage Slip',
    saveButtonLabel: 'Save Triage Note',
    slipBannerLabel: 'VOICEVAULT CLINIC · NURSING TRIAGE & VITALS',
    slipTitle: 'Outpatient Nursing Triage Slip',
    slipModalTitle: 'Printable Nursing Triage & Vitals Slip',
    slipDisclaimer:
      'Voice-assisted nursing triage note — hand over to attending physician for clinical diagnosis and Rx.',
    verificationTitle: 'Nursing Triage Verification',
    verificationDescription:
      'I have verified patient vitals, triage symptoms, and physician referral details before handoff.',
    capturePlaceholder:
      'Start speaking or paste Wispr Flow dictation... e.g. "OPD-1042 walk-in triage: pet dard and acidity since morning, no fever, BP 122/80, SpO2 99 percent, referred to Dr. Rao"',
    summaryBoxLabel: 'Triage Handoff / Patient Summary',
    copySummaryLabel: 'Copy Summary',
    showRxCalloutWhenEmpty: false,
  },
  'Front-Desk Coordinator': {
    role: 'Front-Desk Coordinator',
    mode: 'clinic',
    printButtonLabel: 'Print Check-In Slip',
    saveButtonLabel: 'Save Check-In Log',
    slipBannerLabel: 'VOICEVAULT CLINIC · OPD CHECK-IN & QUEUE SLIP',
    slipTitle: 'OPD Registration & Lab Check-In Slip',
    slipModalTitle: 'Printable OPD Check-In & Follow-Up Slip',
    slipDisclaimer:
      'Front-desk intake & lab receipt slip — not a medical prescription. Clinical orders require physician sign-off.',
    verificationTitle: 'Front-Desk Intake Verification',
    verificationDescription:
      'I have verified the OPD token, patient details, lab report collection, and appointment queue entry.',
    capturePlaceholder:
      'Start speaking or paste Wispr Flow dictation... e.g. "OPD-1042 follow-up check-in: patient reports no fever today, Dengue NS1 negative, CBC report collected at counter, queued for Dr. Rao"',
    summaryBoxLabel: 'Patient Check-In & Queue Update',
    copySummaryLabel: 'Copy WhatsApp',
    showRxCalloutWhenEmpty: false,
  },
  'Shift Supervisor': {
    role: 'Shift Supervisor',
    mode: 'field',
    printButtonLabel: 'Print Incident Slip',
    saveButtonLabel: 'Save Shift Log',
    slipBannerLabel: 'VOICEVAULT FIELD OPS · SHIFT INSPECTION & INCIDENT REPORT',
    slipTitle: 'Warehouse Floor & Shift Incident Slip',
    slipModalTitle: 'Printable GRN Discrepancy & Shift Incident Slip',
    slipDisclaimer:
      'Voice-assisted floor inspection record — shift supervisor verification required prior to carrier POD sign-off.',
    verificationTitle: 'Supervisor Safety Verification',
    verificationDescription:
      'I have verified SKU counts, manifest variance, and equipment safety lockout status prior to sign-off.',
    capturePlaceholder:
      'Start speaking or paste Wispr Flow dictation... e.g. "GRN-8821 walkthrough at bay char: 14 units of sku 902 damaged, maal kam hai by 6 boxes, forklift 2 hydraulic leak — trigger safety lockout"',
    summaryBoxLabel: 'Shift Handover Note (WMS / Ops Chat)',
    copySummaryLabel: 'Copy Handover',
    showRxCalloutWhenEmpty: true,
  },
  'Quality Inspector': {
    role: 'Quality Inspector',
    mode: 'field',
    printButtonLabel: 'Print QC Slip',
    saveButtonLabel: 'Save QC Audit',
    slipBannerLabel: 'VOICEVAULT FIELD OPS · QUALITY CONTROL INSPECTION',
    slipTitle: 'Warehouse QC Inspection Report',
    slipModalTitle: 'Printable Quality Control Inspection Slip',
    slipDisclaimer:
      'Voice-assisted QC inspection record — verify cold-chain logs and quarantine tags before releasing batch.',
    verificationTitle: 'QC Inspector Sign-Off',
    verificationDescription:
      'I have verified temperature logs, carton damage counts, and hold/quarantine disposition.',
    capturePlaceholder:
      'Start speaking or paste Wispr Flow dictation... e.g. "GRN-8840 completed standard bay check at Cold Storage Zone B, temperature log normal at 4 degrees, zero damaged SKUs"',
    summaryBoxLabel: 'QC Audit Summary (WMS / Ops Chat)',
    copySummaryLabel: 'Copy QC Note',
    showRxCalloutWhenEmpty: true,
  },
  'Dispatch Lead': {
    role: 'Dispatch Lead',
    mode: 'field',
    printButtonLabel: 'Print Dispatch Slip',
    saveButtonLabel: 'Save Dispatch Log',
    slipBannerLabel: 'VOICEVAULT FIELD OPS · FLEET DISPATCH & MANIFEST SLIP',
    slipTitle: 'Outbound Fleet & Dispatch Release Slip',
    slipModalTitle: 'Printable Outbound Dispatch & Manifest Slip',
    slipDisclaimer:
      'Voice-assisted dispatch gate slip — confirm vehicle seal number and revised ETA with hub control.',
    verificationTitle: 'Dispatch Manifest Verification',
    verificationDescription:
      'I have verified vehicle registration, dock clearance, seal status, and carrier ETA updates.',
    capturePlaceholder:
      'Start speaking or paste Wispr Flow dictation... e.g. "Vehicle MH-04-DK-4412 at bay char cleared for loading after standard bay check, zero damaged SKUs, gadi late hai from Bhiwandi hub by 90 minutes"',
    summaryBoxLabel: 'Dispatch & Fleet Update (WMS / Ops Chat)',
    copySummaryLabel: 'Copy Dispatch Note',
    showRxCalloutWhenEmpty: true,
  },
};

export function getRoleWorkflowConfig(mode: WorkspaceMode, role: string): RoleWorkflowConfig {
  if (ROLE_CONFIGS[role]) {
    return ROLE_CONFIGS[role];
  }
  return mode === 'clinic' ? ROLE_CONFIGS.Doctor : ROLE_CONFIGS['Shift Supervisor'];
}
