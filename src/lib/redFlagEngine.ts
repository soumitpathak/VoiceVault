import { ClinicFields, FieldOpsFields, StructuredFields, WorkspaceMode } from '../types/voicevault';

export interface RedFlagAlert {
  id: string;
  severity: 'P1' | 'P2';
  severityLabel: string;
  title: string;
  guidance: string;
  escalationMessage?: string;
}

export function detectRedFlags(
  mode: WorkspaceMode,
  normalizedText: string,
  fields: StructuredFields
): RedFlagAlert[] {
  const combined = `${normalizedText} ${Object.values(fields).join(' ')}`.toLowerCase();
  if (!combined.trim()) return [];

  const alerts: RedFlagAlert[] = [];

  if (mode === 'clinic') {
    const c = fields as ClinicFields;

    // P1: Urgent cardiac / respiratory / emergency triage signs
    if (
      /\b(chest pain|shortness of breath|breathlessness|unconscious|seizure|stroke|severe bleeding|spo2\s*(?:is\s*)?(?:8\d|9[0-3]))\b/.test(
        combined
      )
    ) {
      alerts.push({
        id: 'clinic_urgent_triage',
        severity: 'P1',
        severityLabel: 'P1 Urgent Clinical Triage',
        title: 'Emergency red-flag symptom detected',
        guidance:
          'Verify vital stability immediately, consider STAT ECG / oxygen support, and prepare emergency escalation if needed.',
        escalationMessage: `[URGENT CLINIC ESCALATION]\nComplaint: ${c.chiefComplaint}\nSymptoms: ${c.symptoms}\nImmediate doctor review requested.`,
      });
    }

    // P1: Dengue / viral hemorrhagic precaution
    if (/\b(dengue|ns1|platelet)\b/.test(combined)) {
      alerts.push({
        id: 'clinic_dengue_protocol',
        severity: 'P1',
        severityLabel: 'P1 Clinical Precaution',
        title: 'Dengue workup flagged — avoid NSAIDs',
        guidance:
          'Avoid Ibuprofen, Diclofenac, and Aspirin due to bleeding risk. Stick to Paracetamol, enforce oral hydration, and schedule 48-hour CBC platelet review.',
      });
    }

    // P2: High-grade fever check
    const tempMatch = combined.match(/\b(10[1-5](?:\.\d)?)\b/);
    if (/\bhigh-grade fever\b/.test(combined) || tempMatch) {
      alerts.push({
        id: 'clinic_high_fever',
        severity: 'P2',
        severityLabel: 'P2 Vitals Watch',
        title: tempMatch
          ? `Elevated temperature logged (${tempMatch[1]}°F)`
          : 'High-grade fever logged',
        guidance:
          'Ensure antipyretic dosing intervals and red-flag return criteria (persistent vomiting, rash, lethargy) are clearly included in the WhatsApp summary.',
      });
    }

    return alerts;
  }

  // Field Ops Mode
  const f = fields as FieldOpsFields;

  // P1: Active safety / equipment hazard
  if (
    /\b(hydraulic|leak|spill|fire|smoke|electrical|injury|safety hazard|lockout|unsafe|exposed wire|collapsed rack)\b/.test(
      combined
    ) &&
    !/\bno active safety hazards\b/.test((f.safetyHazards || '').toLowerCase())
  ) {
    alerts.push({
      id: 'field_safety_lockout',
      severity: 'P1',
      severityLabel: 'P1 Safety Lockout',
      title: 'Immediate equipment / floor safety hazard detected',
      guidance:
        'Tag affected equipment out of service, deploy perimeter hazard cones, and escalate to Facility Maintenance before resuming bay loading.',
      escalationMessage: `[P1 SAFETY ESCALATION]\nZone: ${f.zoneFacility || 'Operations Floor'}\nHazard: ${f.safetyHazards}\nAction: Equipment tagged out of service — immediate maintenance dispatch required.`,
    });
  }

  // P2: Stock variance / damaged SKU discrepancy
  if (
    (/\b(stock shortage|manifest variance|shortage|missing|boxes against manifest)\b/.test(combined) ||
      (/\b(torn|damaged|crushed|broken)\b/.test(combined) && !/\bzero damaged\b/.test(combined)))
  ) {
    alerts.push({
      id: 'field_inventory_variance',
      severity: 'P2',
      severityLabel: 'P2 GRN / Inventory Variance',
      title: 'Damaged SKU or manifest shortage logged',
      guidance:
        'Capture carton photos and raise a WMS GRN discrepancy note before signing off the carrier Proof of Delivery (POD).',
    });
  }

  // P2: Dispatch SLA delay
  if (
    /\b(dispatch delay|gadi late|truck late|delayed by|90 minutes|2 hours|late from)\b/.test(
      combined
    )
  ) {
    alerts.push({
      id: 'field_dispatch_sla',
      severity: 'P2',
      severityLabel: 'P2 Dispatch SLA Alert',
      title: 'Inbound / outbound dispatch delay flagged',
      guidance:
        'Update dock slot schedule and notify downstream dispatch recipients with revised ETA.',
      escalationMessage: `[DISPATCH SLA UPDATE]\nZone: ${f.zoneFacility}\nDelay: ${f.dispatchDelays}\nPlease adjust receiving bay slot accordingly.`,
    });
  }

  return alerts;
}
