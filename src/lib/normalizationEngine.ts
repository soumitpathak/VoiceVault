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

  // Longest phrases first so "tez bukhar" matches before "bukhar"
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

/**
 * Splits both punctuated text AND unpunctuated continuous Web Speech API run-on
 * speech into clean semantic clauses using natural spoken transition cues.
 */
function segmentSpokenClauses(text: string, mode: WorkspaceMode): string[] {
  // First split on explicit punctuation or newlines
  const roughParts = text
    .split(/(?<=[.!?])\s+|\s*;\s*|\n+|\s+—\s+|\s+-\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Spoken boundary cues where speakers naturally move to the next clinical/ops topic without pausing for punctuation
  const boundaryRegex =
    mode === 'clinic'
      ? /\s+(?=(?:vitals\b|temp\b|temperature\b|bp\b|spo2\b|start\b|started\b|prescribe\b|give\b|order\b|ordered\b|check(?!-in)\b|advise\b|advised\b|apply\b|referred\b|follow[\s-]up\s+(?:in|after|advice|review)\b|also\b|and\s+(?:start|started|order|ordered|prescribe|advise|advised|apply|referred|give)\b))/gi
      : /\s+(?=(?:walkthrough\b|completed\b|also\b|temperature\b|temp\b|forklift\b|mark\s+as\b|trigger\b|dispatch\s+delay\b|dispatched\b|ready\s+for\b|zero\s+damaged\b|stock\s+shortage\b|however\b|add\s+to\b|and\s+(?:mark|trigger|dispatch|report|log)\b))/gi;

  const clauses: string[] = [];

  for (const part of roughParts) {
    // Also break on commas when clauses are long (> 60 chars)
    const commaParts =
      part.length > 60
        ? part.split(/,\s+(?=[a-zA-Z0-9])/).map((p) => p.trim()).filter(Boolean)
        : [part];

    for (const cp of commaParts) {
      const subParts = cp
        .split(boundaryRegex)
        .map((s) => s.replace(/^(?:and|also|however)\s+/i, '').trim())
        .filter(Boolean);
      clauses.push(...subParts);
    }
  }

  return clauses;
}

function cleanJoin(items: string[], separator = ' · '): string {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim().replace(/^[,.;:\-\s]+|[,;\s]+$/g, '');
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    // Skip if already fully contained in a longer accepted item
    const alreadyCovered = unique.some((u) => u.toLowerCase().includes(key));
    if (alreadyCovered) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  return unique.join(separator);
}

export function parseStructuredFieldsLocal(
  normalizedText: string,
  mode: WorkspaceMode,
  matches: MatchAnnotation[],
  role: string,
  authorName: string
): { fields: StructuredFields; summaryText: string } {
  const snippetTexts = matches.filter((m) => m.kind === 'snippet').map((m) => m.canonical);

  // Strip expanded multi-sentence snippets and their trigger connectors temporarily
  // when segmenting clauses so snippet text and words like "and apply ... for follow-up advice"
  // or "after <snippet>" don't leave broken fragments in unrelated fields
  let workingText = normalizedText;
  for (const snip of snippetTexts) {
    const escaped = escapeRegExp(snip);
    const snippetConnectorRe = new RegExp(
      `(?:,?\\s*(?:and\\s+)?(?:apply|trigger|completed|after|with)\\s+)?${escaped}(?:\\s+for\\s+(?:follow[\\s-]up\\s+)?(?:advice|diet(?:\\s+and\\s+hydration)?))?`,
      'gi'
    );
    workingText = workingText.replace(snippetConnectorRe, ' ');
  }
  workingText = workingText
    .replace(/\b(?:and\s+)?(?:apply|trigger)\s*[.,;]?/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;])/g, '$1')
    .trim();

  const clauses = segmentSpokenClauses(workingText, mode);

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

    const complaintClauses: string[] = [];
    const symptomClauses: string[] = [];
    const rxClauses: string[] = [];
    const labClauses: string[] = [];
    const followUpClauses: string[] = [];

    for (const clause of clauses) {
      const lower = clause.toLowerCase();

      // Priority classification so run-on speech routes each clause cleanly to its best home
      const isRx =
        /\b(start|started|prescribe|prescribed|rx|tablet|mg|twice daily|once daily|od\b|bd\b|tds\b|after food|before breakfast|before meals|paracetamol|pantoprazole|syrup|capsule|dolo|azithromycin|amoxicillin)\b/.test(
          lower
        ) || medMatches.some((med) => lower.includes(med.toLowerCase()));

      const isLab =
        /\b(order|ordered|lab|test|antigen|blood count|cbc|xray|x-ray|scan|ecg|urine|culture|panel|thyroid|hba1c|lipid)\b/.test(
          lower
        );

      const isFollowUp =
        /\b(follow[\s-]up|advice|advised|hydration|diet|rest|review|refer|referred|ors|sponging|avoid|apply|protocol)\b/.test(
          lower
        );

      const isVitalOrSymptom =
        /\b(vitals|temp|temperature|bp\b|spo2|pulse|fever|pain|ache|throat|acidity|cough|cold|vomit|nausea|headache|dizziness|weakness|no fever)\b/.test(
          lower
        ) || symptomMatches.some((s) => lower.includes(s.toLowerCase()));

      const isComplaintLead =
        /\b(patient|complaining|walk-in|presenting|came with|c\/o|since|check-in|registration|nursing intake)\b/.test(
          lower
        );

      if (isRx && !isComplaintLead) {
        rxClauses.push(clause);
      } else if (isLab && !isComplaintLead) {
        labClauses.push(clause);
      } else if (isFollowUp && !isComplaintLead && !isRx) {
        // Ignore stub clauses like "for follow-up advice" when a snippet already expanded
        if (!/^(?:and\s+)?(?:apply\s+)?(?:for\s+)?(?:follow[\s-]up\s+)?(?:advice|diet(?:\s+and\s+hydration)?)?\.?$/i.test(clause.trim())) {
          followUpClauses.push(clause);
        }
      } else if (isComplaintLead && complaintClauses.length === 0) {
        complaintClauses.push(clause);
      } else if (isVitalOrSymptom) {
        if (complaintClauses.length === 0) {
          complaintClauses.push(clause);
        } else {
          symptomClauses.push(clause);
        }
      } else if (complaintClauses.length === 0) {
        complaintClauses.push(clause);
      } else {
        followUpClauses.push(clause);
      }
    }

    const chiefComplaint =
      cleanJoin(complaintClauses, '. ') ||
      (symptomMatches.length > 0
        ? `Presenting with ${cleanJoin(symptomMatches, ', ')}`
        : clauses[0] || '');

    const symptoms = cleanJoin([...symptomMatches, ...symptomClauses], ' · ');
    const prescriptions =
      cleanJoin(rxClauses, '. ') || cleanJoin(medMatches, ', ');

    const labCandidates = [
      ...labClauses,
      ...diagMatches.filter((d) => /antigen|blood|count|test|cbc|panel|scan/i.test(d)),
    ];
    const labOrders = cleanJoin(labCandidates, ', ');

    const followUpAdvice = cleanJoin([...followUpClauses, ...snippetTexts], ' ');

    const fields: ClinicFields = {
      chiefComplaint: chiefComplaint.slice(0, 600),
      symptoms: (symptoms || 'Vitals and symptoms reviewed during visit.').slice(0, 800),
      prescriptions: (prescriptions || 'None prescribed').slice(0, 1000),
      labOrders: (labOrders || 'None ordered').slice(0, 600),
      followUpAdvice: (followUpAdvice || 'Monitor symptoms and follow up if condition persists.').slice(
        0,
        1200
      ),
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

  const zoneClauses: string[] = [];
  const damageClauses: string[] = [];
  const stockClauses: string[] = [];
  const safetyClauses: string[] = [];
  const equipClauses: string[] = [];
  const dispatchClauses: string[] = [];

  for (const clause of clauses) {
    const lower = clause.toLowerCase();

    const isSafety = /\b(hazard|leak|spill|unsafe|lockout|fire|injury|obstruction|cones|hydraulic)\b/.test(
      lower
    );
    const isDamage =
      /\b(damaged|damage|torn|broken|crushed|dent|moisture|rejected|quarantined|zero damaged)\b/.test(
        lower
      );
    const isStock =
      /\b(shortage|variance|manifest|missing|boxes|short|discrepancy|overage|stock)\b/.test(lower);
    const isDispatch =
      /\b(delay|late|dispatch|dispatched|truck|vehicle|eta|minutes|hours|ready for.*dispatch|inbound|outbound|hub|staged for|replenishment|cleared for loading)\b/.test(
        lower
      );
    const isEquip =
      /\b(forklift|temperature|scanner|dock lock|racking|extinguisher|check|normal|degrees|equipment|seal verified)\b/.test(
        lower
      );
    const isZone = /\b(bay|zone|cold storage|aisle|dock|hub|depot|warehouse|floor)\b/.test(lower);

    if (isZone) {
      zoneClauses.push(clause);
    }

    if (isSafety) {
      safetyClauses.push(clause);
    } else if (isDamage) {
      damageClauses.push(clause);
    } else if (isStock) {
      stockClauses.push(clause);
    } else if (isDispatch) {
      dispatchClauses.push(clause);
    } else if (isEquip) {
      equipClauses.push(clause);
    }
  }

  const safetySnippets = snippetTexts.filter((s) => /tagged out|hazard|lockout|safety/i.test(s));
  const equipSnippets = snippetTexts.filter((s) => /dock|rack|scanner|temperature|aisle/i.test(s));

  const zoneFacility =
    cleanJoin(zoneMatches, ' / ') ||
    zoneClauses[0] ||
    'Main Operations Floor';

  const damagedSkus = cleanJoin(damageClauses, '. ') || 'None reported';

  const stockDiscrepancies =
    cleanJoin(stockClauses, '. ') || 'No manifest variance reported';

  const safetyHazards =
    cleanJoin([...safetyClauses, ...safetySnippets], ' ') || 'No active safety hazards flagged';

  const equipmentChecks =
    cleanJoin([...equipClauses, ...equipSnippets], ' ') || 'Standard visual equipment check logged';

  const dispatchDelays =
    cleanJoin(dispatchClauses, '. ') || 'On schedule — no dispatch delays';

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
  authorName: string,
  recordRef?: string
): string {
  const timestamp = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const cleanRef = recordRef?.trim();

  if (mode === 'clinic') {
    const c = fields as ClinicFields;
    return [
      `*Consultation Summary* (${timestamp})`,
      ...(cleanRef ? [`*Patient Ref:* ${cleanRef}`] : []),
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
    ...(cleanRef ? [`GRN / Shipment Ref: ${cleanRef}`] : []),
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
  matchedCount: number,
  recordRef?: string
): string {
  const header =
    mode === 'clinic'
      ? `VOICEVAULT BHARAT — CLINICAL CONSULTATION RECORD`
      : `VOICEVAULT BHARAT — FIELD OPERATIONS & SHIFT LOG`;
  const cleanRef = recordRef?.trim();

  const lines = [
    header,
    ...(cleanRef
      ? [`${mode === 'clinic' ? 'Patient Ref / Token' : 'GRN / Shipment Ref'}: ${cleanRef}`]
      : []),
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

export function extractRecordRef(text: string, mode: WorkspaceMode): string {
  const trimmed = text.trim();
  if (!trimmed) return '';

  if (mode === 'clinic') {
    const opdMatch = trimmed.match(/\b(?:OPD|UHID|PT|TOKEN)[-\s#]?([A-Z0-9]{2,12})\b/i);
    if (opdMatch) return `${opdMatch[0].toUpperCase().replace(/\s+/g, '-')}`;

    const namedPatient = trimmed.match(
      /\b[Pp]atient\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/
    );
    if (namedPatient) {
      const candidate = namedPatient[1].trim();
      if (!/^(complaining|presenting|came|has|with|is|was|age|male|female)$/i.test(candidate)) {
        return candidate;
      }
    }
    return '';
  }

  const grnMatch = trimmed.match(/\b(?:GRN|AWB|PO|DN|SHIPMENT)[-\s#]?([A-Z0-9]{2,14})\b/i);
  if (grnMatch) return grnMatch[0].toUpperCase().replace(/\s+/g, '-');

  const vehicleMatch = trimmed.match(/\b([A-Z]{2}[-\s]?\d{2}[-\s]?[A-Z]{1,2}[-\s]?\d{4})\b/i);
  if (vehicleMatch) return vehicleMatch[1].toUpperCase().replace(/\s+/g, '-');

  return '';
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
