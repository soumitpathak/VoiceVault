import { ClinicFields, FieldOpsFields, StructuredFields, WorkspaceMode } from '../types/voicevault';

export interface RedFlagAlert {
  id: string;
  severity: 'P1' | 'P2';
  severityLabel: string;
  title: string;
  guidance: string;
  escalationMessage?: string;
}

const PRE_NEGATION_RE =
  /\b(?:no|not|none|nil|denies|denied|without|negative\s+for|ruled\s+out|stopped|discontinued|avoid|avoided|avoiding|resolved|absent|free\s+of|zero|nahi|nahin|band\s+kar\s+di|band\s+kiya)\b(?:\s+[a-z0-9/-]+){0,5}\s*$/i;

const POST_NEGATION_RE =
  /^\s*(?:[a-z0-9/-]+\s+){0,3}(?:negative|ruled\s+out|absent|resolved|cleared|fixed|normal|none|nil|not\s+found|not\s+detected|verified|intact)\b/i;

/**
 * Returns the first affirmative (non-negated) match of `pattern` in `text`.
 * Prevents false clinical/safety alerts on statements like "no fever",
 * "stopped ibuprofen", "dengue NS1 negative", or "zero damaged cartons".
 */
function findAffirmativeMatch(text: string, pattern: RegExp): RegExpExecArray | null {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const globalRe = new RegExp(pattern.source, flags);

  let match: RegExpExecArray | null;
  while ((match = globalRe.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;

    const rawBefore = text.slice(Math.max(0, start - 56), start);
    const clauseBefore = rawBefore.split(/[.;!?\n·]/).pop() || '';
    if (PRE_NEGATION_RE.test(clauseBefore)) {
      continue;
    }

    const rawAfter = text.slice(end, Math.min(text.length, end + 42));
    const clauseAfter = rawAfter.split(/[.;!?\n·,]/)[0] || '';
    if (POST_NEGATION_RE.test(clauseAfter)) {
      continue;
    }

    return match;
  }

  return null;
}

export function detectRedFlags(
  mode: WorkspaceMode,
  normalizedText: string,
  fields: StructuredFields
): RedFlagAlert[] {
  const combined = `${normalizedText} · ${Object.values(fields).join(' · ')}`.toLowerCase();
  if (!combined.trim()) return [];

  const alerts: RedFlagAlert[] = [];

  if (mode === 'clinic') {
    const c = fields as ClinicFields;

    // P1: Urgent cardiac / respiratory / emergency triage signs (negation-aware)
    const urgentMatch = findAffirmativeMatch(
      combined,
      /\b(chest pain|shortness of breath|breathlessness|unconscious|seizure|stroke|severe bleeding|spo2\s*(?:is\s*)?(?:8\d|9[0-3]))\b/i
    );
    if (urgentMatch) {
      alerts.push({
        id: 'clinic_urgent_triage',
        severity: 'P1',
        severityLabel: 'P1 Urgent Clinical Triage',
        title: `Emergency red-flag symptom detected (${urgentMatch[0]})`,
        guidance:
          'Verify vital stability immediately, consider STAT ECG / oxygen support, and escalate to emergency care if unstable. Clinician review required.',
        escalationMessage: `[URGENT CLINIC ESCALATION]\nComplaint: ${c.chiefComplaint}\nSymptoms: ${c.symptoms}\nImmediate doctor review requested.`,
      });
    }

    // P1: Dengue / viral hemorrhagic precaution + explicit NSAID contraindication check
    const dengueMatch = findAffirmativeMatch(combined, /\b(dengue|ns1|platelet)\b/i);
    if (dengueMatch) {
      const rxAndText = `${normalizedText} · ${c.prescriptions}`.toLowerCase();
      const nsaidMatch = findAffirmativeMatch(
        rxAndText,
        /\b(ibuprofen|diclofenac|aspirin|combiflam|brufen|voveran|naproxen|aceclofenac|nimesulide)\b/i
      );

      if (nsaidMatch) {
        alerts.push({
          id: 'clinic_dengue_nsaid_contraindication',
          severity: 'P1',
          severityLabel: 'P1 Medication Contraindication',
          title: `NSAID (${nsaidMatch[0]}) detected alongside Dengue workup`,
          guidance:
            'High bleeding risk in suspected Dengue. Remove Ibuprofen/Diclofenac/Aspirin from prescriptions unless clinically overridden, switch to Paracetamol, and confirm clinician sign-off.',
        });
      } else {
        alerts.push({
          id: 'clinic_dengue_protocol',
          severity: 'P1',
          severityLabel: 'P1 Clinical Precaution',
          title: 'Dengue workup flagged — avoid NSAIDs',
          guidance:
            'Avoid Ibuprofen, Diclofenac, and Aspirin due to bleeding risk. Stick to Paracetamol, enforce oral hydration, and schedule 48-hour CBC platelet review.',
        });
      }
    }

    // P2: High-grade fever check (negation-aware)
    const tempMatch = findAffirmativeMatch(combined, /\b(10[1-5](?:\.\d)?)(?:\s*°?\s*[fF])?\b/i);
    const highFeverMatch = findAffirmativeMatch(combined, /\bhigh-grade fever\b/i);
    if (highFeverMatch || tempMatch) {
      alerts.push({
        id: 'clinic_high_fever',
        severity: 'P2',
        severityLabel: 'P2 Vitals Watch',
        title: tempMatch
          ? `Elevated temperature logged (${tempMatch[1]}°F)`
          : 'High-grade fever logged',
        guidance:
          'Confirm antipyretic dosing intervals and return red-flags (persistent vomiting, rash, lethargy) before releasing patient instructions.',
      });
    }

    return alerts;
  }

  // Field Ops Mode (negation-aware)
  const f = fields as FieldOpsFields;

  // P1: Active safety / equipment hazard (excludes routine 'fire extinguisher seal verified')
  const safetyMatch = findAffirmativeMatch(
    combined,
    /\b(hydraulic(?:\s+oil)?\s+leak|hydraulic|oil\s+leak|leak|spill|fire(?!\s+(?:extinguisher|exit|drill|safety\s+check|alarm\s+check))|smoke|electrical|injury|safety hazard|lockout|unsafe|exposed wire|collapsed rack)\b/i
  );
  if (safetyMatch) {
    alerts.push({
      id: 'field_safety_lockout',
      severity: 'P1',
      severityLabel: 'P1 Safety Lockout',
      title: `Immediate equipment / floor safety hazard detected (${safetyMatch[0]})`,
      guidance:
        'Tag affected equipment out of service, deploy perimeter hazard cones, and escalate to Facility Maintenance before resuming bay loading.',
      escalationMessage: `[P1 SAFETY ESCALATION]\nZone: ${f.zoneFacility || 'Operations Floor'}\nHazard: ${f.safetyHazards}\nAction: Equipment tagged out of service — immediate maintenance dispatch required.`,
    });
  }

  // P2: Stock variance / damaged SKU discrepancy (negation-aware)
  const stockVarianceMatch = findAffirmativeMatch(
    combined,
    /\b(stock shortage|manifest variance|shortage|missing|boxes against manifest)\b/i
  );
  const damageMatch = findAffirmativeMatch(combined, /\b(torn|damaged|crushed|broken)\b/i);
  if (stockVarianceMatch || damageMatch) {
    alerts.push({
      id: 'field_inventory_variance',
      severity: 'P2',
      severityLabel: 'P2 GRN / Inventory Variance',
      title: 'Damaged SKU or manifest shortage logged',
      guidance:
        'Capture carton photos and verify WMS GRN discrepancy count before signing off the carrier Proof of Delivery (POD).',
    });
  }

  // P2: Dispatch SLA delay (negation-aware)
  const delayMatch = findAffirmativeMatch(
    combined,
    /\b(dispatch delay|gadi late|truck late|delayed by|90 minutes|2 hours|late from)\b/i
  );
  if (delayMatch) {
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
