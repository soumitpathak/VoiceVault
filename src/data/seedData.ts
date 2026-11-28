import {
  ClinicRole,
  DemoPreset,
  DictionaryCategory,
  FieldRole,
  TeamSeatMember,
  WorkspaceMode,
} from '../types/voicevault';

export const CLINIC_ROLES: ClinicRole[] = ['Doctor', 'Nurse', 'Front-Desk Coordinator'];
export const FIELD_ROLES: FieldRole[] = ['Shift Supervisor', 'Quality Inspector', 'Dispatch Lead'];

export const CLINIC_CATEGORIES: DictionaryCategory[] = ['Medication', 'Diagnosis', 'Symptom'];
export const FIELD_CATEGORIES: DictionaryCategory[] = ['Warehouse Zone', 'SKU Format', 'Ops Status'];
export const ALL_CATEGORIES: DictionaryCategory[] = [...CLINIC_CATEGORIES, ...FIELD_CATEGORIES];

export interface SeedTerm {
  id: string;
  canonical: string;
  category: DictionaryCategory;
  mode: WorkspaceMode;
  aliases: string[];
}

export interface SeedSnippet {
  id: string;
  trigger: string;
  expansion: string;
  mode: WorkspaceMode;
  category: string;
}

export const DEFAULT_DICTIONARY_TERMS: SeedTerm[] = [
  // Clinic Mode terms
  {
    id: 'seed_term_high_fever',
    canonical: 'High-Grade Fever',
    category: 'Symptom',
    mode: 'clinic',
    aliases: ['tez bukhar', 'high bukhar', 'bahut bukhar'],
  },
  {
    id: 'seed_term_fever',
    canonical: 'Fever',
    category: 'Symptom',
    mode: 'clinic',
    aliases: ['bukhar', 'jwara', 'tap', 'jwaram'],
  },
  {
    id: 'seed_term_abdominal_pain',
    canonical: 'Abdominal Pain',
    category: 'Symptom',
    mode: 'clinic',
    aliases: ['pet dard', 'stomach dard', 'pait dard', 'vayiru vali'],
  },
  {
    id: 'seed_term_throat_pain',
    canonical: 'Pharyngitis / Sore Throat',
    category: 'Symptom',
    mode: 'clinic',
    aliases: ['gala kharab', 'throat pain', 'gale mein dard'],
  },
  {
    id: 'seed_term_acidity',
    canonical: 'Gastric Acidity (GERD)',
    category: 'Diagnosis',
    mode: 'clinic',
    aliases: ['acidity', 'gas trouble', 'jalan', 'pet mein jalan'],
  },
  {
    id: 'seed_term_paracetamol',
    canonical: 'Paracetamol 650mg (Dolo 650)',
    category: 'Medication',
    mode: 'clinic',
    aliases: ['para 650', 'dolo 650', 'paracetamol 650', 'pcm 650'],
  },
  {
    id: 'seed_term_pantoprazole',
    canonical: 'Pantoprazole 40mg (OD before breakfast)',
    category: 'Medication',
    mode: 'clinic',
    aliases: ['pan 40', 'pantop 40', 'pantoprazole 40'],
  },
  {
    id: 'seed_term_dengue_ns1',
    canonical: 'Dengue NS1 Antigen',
    category: 'Diagnosis',
    mode: 'clinic',
    aliases: ['dengue ns1', 'dengue test', 'ns1 test', 'ns1'],
  },
  {
    id: 'seed_term_cbc',
    canonical: 'Complete Blood Count (CBC)',
    category: 'Diagnosis',
    mode: 'clinic',
    aliases: ['cbc lab test', 'cbc test', 'cbc'],
  },
  // Field Ops Mode terms
  {
    id: 'seed_term_bay_04',
    canonical: 'Loading Bay-04',
    category: 'Warehouse Zone',
    mode: 'field',
    aliases: ['bay char', 'bay four', 'bay 4', 'loading bay four'],
  },
  {
    id: 'seed_term_cold_zone_b',
    canonical: 'Cold Storage Zone-B',
    category: 'Warehouse Zone',
    mode: 'field',
    aliases: ['cold storage zone b', 'cold zone b', 'chiller zone b'],
  },
  {
    id: 'seed_term_sku_902',
    canonical: 'SKU-WH-902',
    category: 'SKU Format',
    mode: 'field',
    aliases: ['sku 902', 'item 902', 'code 902'],
  },
  {
    id: 'seed_term_stock_shortage',
    canonical: 'Stock Shortage (Manifest Variance)',
    category: 'Ops Status',
    mode: 'field',
    aliases: ['maal kam hai', 'stock kam hai', 'shortage hai', 'boxes kam'],
  },
  {
    id: 'seed_term_dispatch_delay',
    canonical: 'Dispatch Delay',
    category: 'Ops Status',
    mode: 'field',
    aliases: ['gadi late hai', 'gaadi late hai', 'truck late hai', 'dispatch late'],
  },
  {
    id: 'seed_term_forklift_leak',
    canonical: 'Forklift-02 Hydraulic Fluid Leak',
    category: 'Ops Status',
    mode: 'field',
    aliases: ['forklift 2 hydraulic leak', 'forklift two leak', 'forklift oil leak'],
  },
  {
    id: 'seed_term_bhiwandi_hub',
    canonical: 'Bhiwandi Regional Hub (MH-04)',
    category: 'Warehouse Zone',
    mode: 'field',
    aliases: ['bhiwandi hub', 'bhiwandi depot'],
  },
];

export const DEFAULT_SNIPPETS: SeedSnippet[] = [
  {
    id: 'seed_snip_viral',
    trigger: 'viral protocol',
    expansion:
      'Maintain oral hydration (ORS/coconut water 2.5L/day), tepid sponging if fever exceeds 101°F, soft home-cooked diet, avoid NSAIDs, and review in 48 hours or sooner if red-flag symptoms appear.',
    mode: 'clinic',
    category: 'Clinical Protocol',
  },
  {
    id: 'seed_snip_gastric',
    trigger: 'gastric advice',
    expansion:
      'Eat small frequent meals, avoid spicy/oily food and late dinners, maintain 2-hour gap before lying down, and continue hydration.',
    mode: 'clinic',
    category: 'Patient Advice',
  },
  {
    id: 'seed_snip_bay_check',
    trigger: 'standard bay check',
    expansion:
      'Dock lock engaged, aisle clear of obstructions, pallet racking intact, fire extinguisher seal verified, and barcode scanner synced with WMS.',
    mode: 'field',
    category: 'Shift Checklist',
  },
  {
    id: 'seed_snip_lockout',
    trigger: 'safety lockout',
    expansion:
      'Equipment tagged out of service, hazard cones deployed around perimeter, maintenance ticket raised, and shift supervisor notified.',
    mode: 'field',
    category: 'Safety Protocol',
  },
];

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'preset_clinic_doctor',
    mode: 'clinic',
    role: 'Doctor',
    title: 'OPD Viral Fever Consult',
    languageHint: 'Hinglish · Clinical Rx',
    transcript:
      'OPD-1042 patient complaining of tez bukhar since two days with body ache and mild throat pain. Vitals stable, temp 101.4. Start Para 650 twice daily after food for three days, order Dengue NS1 and CBC lab test, and apply viral protocol for follow-up advice.',
  },
  {
    id: 'preset_clinic_doctor_gerd',
    mode: 'clinic',
    role: 'Doctor',
    title: 'Gastric Acidity & Follow-Up',
    languageHint: 'Hinglish · Outpatient Rx',
    transcript:
      'OPD-1088 patient reports pet dard and severe acidity since three days, no fever. Start Pan 40 for ten days and apply gastric advice.',
  },
  {
    id: 'preset_clinic_nurse',
    mode: 'clinic',
    role: 'Nurse',
    title: 'Walk-in Triage Note',
    languageHint: 'Hinglish · Triage Intake',
    transcript:
      'OPD-1042 walk-in triage: patient with pet dard and acidity since morning, no fever, vitals BP 122/80, SpO2 99 percent. Started Pan 40 before meals, referred to Dr. Rao, apply gastric advice.',
  },
  {
    id: 'preset_clinic_nurse_vitals',
    mode: 'clinic',
    role: 'Nurse',
    title: 'Fever & Vitals Screening',
    languageHint: 'Hinglish · Vitals Log',
    transcript:
      'OPD-1091 nursing intake: tez bukhar 101.8F since yesterday with gala kharab, pulse 94, SpO2 98 percent. Flagged for priority consult and Dengue NS1 screening.',
  },
  {
    id: 'preset_clinic_frontdesk',
    mode: 'clinic',
    role: 'Front-Desk Coordinator',
    title: 'OPD Follow-Up & Lab Check-In',
    languageHint: 'Hinglish · Front Desk',
    transcript:
      'OPD-1042 follow-up check-in: patient reports no fever today, Dengue NS1 negative, CBC lab test report collected at counter, scheduled review with Dr. Rao after meals.',
  },
  {
    id: 'preset_clinic_frontdesk_reg',
    mode: 'clinic',
    role: 'Front-Desk Coordinator',
    title: 'New Walk-In Registration',
    languageHint: 'English · Reception',
    transcript:
      'OPD-1105 new registration for Ramesh Kumar: complaining of throat pain and mild bukhar since morning, queued for triage desk and WhatsApp slip consent recorded.',
  },
  {
    id: 'preset_field_supervisor',
    mode: 'field',
    role: 'Shift Supervisor',
    title: 'Bay-04 Inbound & Hazard',
    languageHint: 'Hinglish · Floor Walkthrough',
    transcript:
      'GRN-8821 walkthrough at bay char: 14 units of sku 902 arrived with torn outer cartons, maal kam hai by 6 boxes against manifest. Forklift 2 hydraulic leak spotted—mark as safety hazard and trigger safety lockout. Also gadi late hai from Bhiwandi hub by 90 minutes, add to shift handover note.',
  },
  {
    id: 'preset_field_supervisor_handover',
    mode: 'field',
    role: 'Shift Supervisor',
    title: 'Evening Shift Handover',
    languageHint: 'Hinglish · Shift Closure',
    transcript:
      'GRN-8834 evening shift check at bay char: completed standard bay check, 2 pallets of sku 902 staged for morning dispatch, Bhiwandi hub replenishment confirmed on time.',
  },
  {
    id: 'preset_field_inspector',
    mode: 'field',
    role: 'Quality Inspector',
    title: 'Cold Storage QC Pass',
    languageHint: 'English · Cold Chain QC',
    transcript:
      'GRN-8840 completed standard bay check at Cold Storage Zone B, temperature log normal at 4 degrees, zero damaged SKUs, ready for evening dispatch.',
  },
  {
    id: 'preset_field_inspector_damage',
    mode: 'field',
    role: 'Quality Inspector',
    title: 'Inbound Carton Damage Audit',
    languageHint: 'Hinglish · QC Exception',
    transcript:
      'GRN-8821 quality audit at bay char: 8 cartons of sku 902 rejected due to moisture damage, maal kam hai by 4 boxes against packing list, quarantined in hold bay.',
  },
  {
    id: 'preset_field_dispatch',
    mode: 'field',
    role: 'Dispatch Lead',
    title: 'Outbound Fleet & Hub Delay',
    languageHint: 'Hinglish · Dispatch Gate',
    transcript:
      'Vehicle MH-04-DK-4412 at bay char cleared for loading after standard bay check, zero damaged SKUs, however gadi late hai from Bhiwandi hub by 90 minutes for second trip.',
  },
  {
    id: 'preset_field_dispatch_cold',
    mode: 'field',
    role: 'Dispatch Lead',
    title: 'Cold Chain Manifest Release',
    languageHint: 'English · Fleet Dispatch',
    transcript:
      'Vehicle KA-01-AG-7720 loaded at Cold Storage Zone B with seal verified, all manifests matched with zero shortage, dispatched on schedule to Bengaluru depot.',
  },
];

export const TEAM_SEAT_ROSTER: TeamSeatMember[] = [
  {
    id: 'seat_ananya',
    name: 'Dr. Ananya Rao',
    role: 'Doctor',
    mode: 'clinic',
    location: 'Indiranagar OPD Clinic, Bengaluru',
    dailyWords: 4280,
    matchRate: 96,
    minutesSaved: 74,
    logsToday: 38,
  },
  {
    id: 'seat_kavita',
    name: 'Nurse Kavita Nair',
    role: 'Nurse',
    mode: 'clinic',
    location: 'Indiranagar OPD Clinic, Bengaluru',
    dailyWords: 2910,
    matchRate: 93,
    minutesSaved: 52,
    logsToday: 44,
  },
  {
    id: 'seat_rohan',
    name: 'Rohan Kulkarni',
    role: 'Front-Desk Coordinator',
    mode: 'clinic',
    location: 'Indiranagar OPD Clinic, Bengaluru',
    dailyWords: 1840,
    matchRate: 91,
    minutesSaved: 36,
    logsToday: 29,
  },
  {
    id: 'seat_arjun',
    name: 'Arjun Deshmukh',
    role: 'Shift Supervisor',
    mode: 'field',
    location: 'Bhiwandi Fulfillment Hub, Maharashtra',
    dailyWords: 3620,
    matchRate: 95,
    minutesSaved: 68,
    logsToday: 27,
  },
  {
    id: 'seat_vikram',
    name: 'Vikram Shetty',
    role: 'Quality Inspector',
    mode: 'field',
    location: 'Peenya Cold Chain Depot, Bengaluru',
    dailyWords: 2740,
    matchRate: 94,
    minutesSaved: 49,
    logsToday: 31,
  },
  {
    id: 'seat_meera',
    name: 'Meera Krishnan',
    role: 'Dispatch Lead',
    mode: 'field',
    location: 'Sriperumbudur Logistics Park, Chennai',
    dailyWords: 3190,
    matchRate: 92,
    minutesSaved: 58,
    logsToday: 34,
  },
];
