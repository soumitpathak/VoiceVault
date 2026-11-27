import {
  ClinicFields,
  DictionaryTerm,
  FieldOpsFields,
  MatchAnnotation,
  NormalizationResult,
  NormalizedSegment,
  StructuredFields,
  TeamSnippet,
  WorkspaceMode,
} from '../types/voicevault';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface ReplacementRule {
  phrase: string;
  canonical: string;
  kind: 'term' | 'snippet';
  category: string;
}

export function normalizeTranscript(
  rawText: string,
  mode: WorkspaceMode,
  terms: DictionaryTerm[],
  snippets: TeamSnippet[]
): NormalizationResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { normalizedText: '', segments: [], matches: [] };
  }

  const rules: ReplacementRule[] = [];

  for (const snippet of snippets) {
    if (snippet.mode !== mode) continue;
    if (!snippet.trigger.trim()) continue;
    rules.push({
      phrase: snippet.trigger.trim(),
      canonical: snippet.expansion.trim(),
      kind: 'snippet',
      category: snippet.category || 'Snippet',
    });
  }

  for (const term of terms) {
    if (term.mode !== mode) continue;
    for (const alias of term.aliases) {
      if (!alias.trim()) continue;
      rules.push({
        phrase: alias.trim(),
        canonical: term.canonical.trim(),
        kind: 'term',
        category: term.category,
      });
    }
  }

  // Sort longest phrases first so "tez bukhar" matches before "bukhar"
  rules.sort((a, b) => b.phrase.length - a.phrase.length);

  if (rules.length === 0) {
    return {
      normalizedText: trimmed,
      segments: [{ text: trimmed }],
      matches: [],
    };
  }

  const pattern = rules
    .map((r) => `\\b${escapeRegExp(r.phrase)}\\b`)
    .join('|');
  const regex = new RegExp(pattern, 'gi');

  const segments: NormalizedSegment[] = [];
  const matches: MatchAnnotation[] = [];
  let lastIndex = 0;

  let m: RegExpExecArray | null;
  while ((m = regex.exec(trimmed)) !== null) {
    const matchedRaw = m[0];
    const startIdx = m.index;

    if (startIdx > lastIndex) {
      segments.push({ text: trimmed.slice(lastIndex, startIdx) });
    }

    const rule = rules.find(
      (r) => r.phrase.toLowerCase() === matchedRaw.toLowerCase()
    );

    if (rule) {
      const annotation: MatchAnnotation = {
        spoken: matchedRaw,
        canonical: rule.canonical,
        kind: rule.kind,
        category: rule.category,
      };
      matches.push(annotation);
      segments.push({
        text: rule.canonical,
        match: annotation,
      });
    } else {
      segments.push({ text: matchedRaw });
    }

    lastIndex = startIdx + matchedRaw.length;
  }

  if (lastIndex < trimmed.length) {
    segments.push({ text: trimmed.slice(lastIndex) });
  }

  const normalizedText = segments.map((s) => s.text).join('');
  return { normalizedText, segments, matches };
}

export function createEmptyFields(mode: WorkspaceMode): StructuredFields {
  if (mode === 'clinic') {
    return {
      chiefComplaint: '',
      symptoms: '',
      prescriptions: '',
      labOrders: '',
      followUpAdvice: '',
    };
  }
  return {
    zoneFacility: '',
    damagedSkus: '',
    stockDiscrepancies: '',
    safetyHazards: '',
    equipmentChecks: '',
    dispatchDelays: '',
  };
}

function splitClauses(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\s*;\s*|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseStructuredFieldsLocal(
  normalizedText: string,
  mode: WorkspaceMode,
  matches: MatchAnnotation[],
  role: string,
  authorName: string
): { fields: StructuredFields; summaryText: string } {
  const clauses = splitClauses(normalizedText);

  if (mode === 'clinic') {
    const symptomMatches = matches
      .filter((m) => m.category === 'Symptom')
      .map((m) => m.canonical);
    const medMatches = matches
      .filter((m) => m.category === 'Medication')
      .map((m) => m.canonical);
    const diagMatches = matches
      .filter((m) => m.category === 'Diagnosis')
      .map((m) => m.canonical);
    const snippetMatches = matches
      .filter((m) => m.kind === 'snippet')
      .map((m) => m.canonical);

    const complaintClauses: string[] = [];
    const symptomClauses: string[] = [];
    const rxClauses: string[] = [];
    const labClauses: string[] = [];
    const followUpClauses: string[] = [];

    for (const clause of clauses) {
      const lower = clause.toLowerCase();

      if (
        /\b(start|started|prescribe|rx|tablet|mg|twice daily|once daily|od|bd|tds|after food|before breakfast|before meals|paracetamol|pantoprazole|syrup|capsule)\b/.test(
          lower
        )
      ) {
        rxClauses.push(clause);
      }

      if (
        /\b(order|lab|test|antigen|blood count|cbc|xray|x-ray|scan|ecg|urine|culture|panel)\b/.test(
          lower
        )
      ) {
        labClauses.push(clause);
      }

      if (
        /\b(follow-up|follow up|advice|advised|hydration|diet|rest|review|refer|referred|ors|sponging|avoid)\b/.test(
          lower
        )
      ) {
        followUpClauses.push(clause);
      }

      if (
        /\b(complaining|walk-in|presenting|since|fever|pain|ache|throat|acidity|cough|cold|vomit|nausea|headache|vitals|temp|bp|spo2)\b/.test(
          lower
        )
      ) {
        if (complaintClauses.length === 0) {
          complaintClauses.push(clause);
        } else {
          symptomClauses.push(clause);
        }
      }
    }

    const chiefComplaint =
      complaintClauses[0] ||
      (symptomMatches.length > 0
        ? `Presenting with ${Array.from(new Set(symptomMatches)).join(', ')}`
        : clauses[0] || '');

    const combinedSymptoms = [
      ...Array.from(new Set(symptomMatches)),
      ...symptomClauses,
    ];
    const symptoms = Array.from(new Set(combinedSymptoms)).join(' · ');

    const prescriptions =
      rxClauses.length > 0
        ? rxClauses.join(' ')
        : Array.from(new Set(medMatches)).join(', ');

    const labOrders =
      labClauses.length > 0
        ? labClauses.join(' ')
        : Array.from(
            new Set(
              diagMatches.filter((d) => /antigen|blood|count|test|cbc/i.test(d))
            )
          ).join(', ');

    const followUpSet = new Set<string>([...followUpClauses, ...snippetMatches]);
    const followUpAdvice = Array.from(followUpSet).join(' ');

    const fields: ClinicFields = {
      chiefComplaint: chiefComplaint.slice(0, 600),
      symptoms: (symptoms || 'Vitals and symptoms reviewed during visit.').slice(0, 800),
      prescriptions: (prescriptions || 'None prescribed').slice(0, 1000),
      labOrders: (labOrders || 'None ordered').slice(0, 600),
      followUpAdvice: (followUpAdvice || 'Monitor symptoms and follow up if condition persists.').slice(0, 1200),
    };

    return {
      fields,
      summaryText: formatSummaryText('clinic', fields, role, authorName),
    };
  }

  // Field Ops Mode
  const zoneMatches = matches
    .filter((m) => m.category === 'Warehouse Zone')
    .map((m) => m.canonical);
  const skuMatches = matches
    .filter((m) => m.category === 'SKU Format')
    .map((m) => m.canonical);
  const snippetMatches = matches
    .filter((m) => m.kind === 'snippet')
    .map((m) => m.canonical);

  const zoneClauses: string[] = [];
  const damageClauses: string[] = [];
  const stockClauses: string[] = [];
  const safetyClauses: string[] = [];
  const equipClauses: string[] = [];
  const dispatchClauses: string[] = [];

  for (const clause of clauses) {
    const lower = clause.toLowerCase();

    if (/\b(bay|zone|cold storage|aisle|dock|hub|depot|warehouse|floor)\b/.test(lower)) {
      zoneClauses.push(clause);
    }
    if (/\b(damaged|torn|broken|crushed|dent|carton|sku|zero damaged)\b/.test(lower)) {
      damageClauses.push(clause);
    }
    if (/\b(shortage|variance|manifest|missing|boxes|short|discrepancy|overage|stock)\b/.test(lower)) {
      stockClauses.push(clause);
    }
    if (/\b(hazard|leak|spill|unsafe|lockout|fire|injury|obstruction|cones)\b/.test(lower)) {
      safetyClauses.push(clause);
    }
    if (/\b(forklift|temperature|scanner|dock lock|racking|extinguisher|check|normal|degrees|equipment)\b/.test(lower)) {
      equipClauses.push(clause);
    }
    if (/\b(delay|late|dispatch|truck|vehicle|eta|minutes|hours|ready for.*dispatch|inbound|outbound)\b/.test(lower)) {
      dispatchClauses.push(clause);
    }
  }

  const zoneFacility =
    zoneMatches.length > 0
      ? Array.from(new Set(zoneMatches)).join(' / ')
      : zoneClauses[0] || 'Main Operations Floor';

  const damagedSkus =
    damageClauses.length > 0
      ? damageClauses.join(' ')
      : skuMatches.length > 0
        ? `Inspect ${Array.from(new Set(skuMatches)).join(', ')}`
        : 'None reported';

  const stockDiscrepancies =
    stockClauses.length > 0 ? stockClauses.join(' ') : 'No manifest variance reported';

  const safetyHazards =
    safetyClauses.length > 0 ? safetyClauses.join(' ') : 'No active safety hazards flagged';

  const equipmentChecks = Array.from(
    new Set([...equipClauses, ...snippetMatches.filter((s) => /dock|rack|scanner|temperature/i.test(s))])
  ).join(' ') || 'Standard visual equipment check logged';

  const dispatchDelays =
    dispatchClauses.length > 0 ? dispatchClauses.join(' ') : 'On schedule — no dispatch delays';

  const fields: FieldOpsFields = {
    zoneFacility: zoneFacility.slice(0, 400),
    damagedSkus: damagedSkus.slice(0, 800),
    stockDiscrepancies: stockDiscrepancies.slice(0, 800),
    safetyHazards: safetyHazards.slice(0, 800),
    equipmentChecks: equipmentChecks.slice(0, 800),
    dispatchDelays: dispatchDelays.slice(0, 800),
  };

  return {
    fields,
    summaryText: formatSummaryText('field', fields, role, authorName),
  };
}

export function formatSummaryText(
  mode: WorkspaceMode,
  fields: StructuredFields,
  role: string,
  authorName: string
): string {
  const timestamp = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (mode === 'clinic') {
    const c = fields as ClinicFields;
    return [
      `*Consultation Summary* (${timestamp})`,
      `Logged by: ${authorName} (${role})`,
      '',
      `*Chief Complaint:* ${c.chiefComplaint || '—'}`,
      `*Symptoms & Findings:* ${c.symptoms || '—'}`,
      `*Prescription:* ${c.prescriptions || 'None'}`,
      `*Lab Tests:* ${c.labOrders || 'None'}`,
      `*Care & Follow-Up:* ${c.followUpAdvice || '—'}`,
      '',
      'Please reply here if symptoms worsen or new warning signs appear.',
    ].join('\n');
  }

  const f = fields as FieldOpsFields;
  return [
    `[SHIFT HANDOVER LOG · ${timestamp}]`,
    `Logged by: ${authorName} (${role})`,
    `Zone / Facility: ${f.zoneFacility || '—'}`,
    `Damaged SKUs: ${f.damagedSkus || 'None'}`,
    `Stock Discrepancies: ${f.stockDiscrepancies || 'None'}`,
    `Safety Hazards: ${f.safetyHazards || 'None'}`,
    `Equipment Checks: ${f.equipmentChecks || '—'}`,
    `Dispatch Status / Delays: ${f.dispatchDelays || 'On schedule'}`,
  ].join('\n');
}

export function formatStructuredLogForCopy(
  mode: WorkspaceMode,
  fields: StructuredFields,
  role: string,
  authorName: string,
  matchedCount: number
): string {
  const header =
    mode === 'clinic'
      ? `VOICEVAULT BHARAT — CLINICAL CONSULTATION RECORD`
      : `VOICEVAULT BHARAT — FIELD OPERATIONS & SHIFT LOG`;

  const lines = [
    header,
    `Author: ${authorName} | Role: ${role} | Dictionary Matches: ${matchedCount}`,
    `Timestamp: ${new Date().toISOString()}`,
    '------------------------------------------------------------',
  ];

  if (mode === 'clinic') {
    const c = fields as ClinicFields;
    lines.push(
      `Chief Complaint: ${c.chiefComplaint || '—'}`,
      `Symptoms: ${c.symptoms || '—'}`,
      `Prescriptions: ${c.prescriptions || '—'}`,
      `Lab Orders: ${c.labOrders || '—'}`,
      `Follow-Up Advice: ${c.followUpAdvice || '—'}`
    );
  } else {
    const f = fields as FieldOpsFields;
    lines.push(
      `Zone / Facility: ${f.zoneFacility || '—'}`,
      `Damaged SKUs: ${f.damagedSkus || '—'}`,
      `Stock Discrepancies: ${f.stockDiscrepancies || '—'}`,
      `Safety Hazards: ${f.safetyHazards || '—'}`,
      `Equipment Checks: ${f.equipmentChecks || '—'}`,
      `Dispatch Delays: ${f.dispatchDelays || '—'}`
    );
  }

  return lines.join('\n');
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
