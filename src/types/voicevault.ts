export type WorkspaceMode = 'clinic' | 'field';

export type ClinicRole = 'Doctor' | 'Nurse' | 'Front-Desk Coordinator';
export type FieldRole = 'Shift Supervisor' | 'Quality Inspector' | 'Dispatch Lead';
export type WorkspaceRole = ClinicRole | FieldRole;

export type DictionaryCategory =
  | 'Medication'
  | 'Diagnosis'
  | 'Symptom'
  | 'Warehouse Zone'
  | 'SKU Format'
  | 'Ops Status';

export type StructuringEngine = 'local' | 'gemini';

export type AppSection = 'workspace' | 'dictionary' | 'logs' | 'team';

export interface UserProfile {
  uid: string;
  displayName: string;
  preferredMode: WorkspaceMode;
  preferredRole: string;
  seededDefaults: boolean;
  totalWordsLogged: number;
  totalLogsCount: number;
  totalMatchedTerms: number;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface DictionaryTerm {
  id: string;
  ownerId: string;
  canonical: string;
  category: DictionaryCategory;
  mode: WorkspaceMode;
  aliases: string[];
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface TeamSnippet {
  id: string;
  ownerId: string;
  trigger: string;
  expansion: string;
  mode: WorkspaceMode;
  category: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ClinicFields {
  chiefComplaint: string;
  symptoms: string;
  prescriptions: string;
  labOrders: string;
  followUpAdvice: string;
}

export interface FieldOpsFields {
  zoneFacility: string;
  damagedSkus: string;
  stockDiscrepancies: string;
  safetyHazards: string;
  equipmentChecks: string;
  dispatchDelays: string;
}

export type StructuredFields = ClinicFields | FieldOpsFields;

export interface VoiceLog {
  id: string;
  ownerId: string;
  mode: WorkspaceMode;
  role: string;
  recordRef?: string;
  rawTranscript: string;
  normalizedTranscript: string;
  matchedTermsCount: number;
  wordCount: number;
  engine: StructuringEngine;
  fields: StructuredFields;
  summaryText: string;
  createdAt?: Date | null;
}

export interface MatchAnnotation {
  spoken: string;
  canonical: string;
  kind: 'term' | 'snippet';
  category: string;
}

export interface NormalizedSegment {
  text: string;
  match?: MatchAnnotation;
}

export interface NormalizationResult {
  normalizedText: string;
  segments: NormalizedSegment[];
  matches: MatchAnnotation[];
}

export interface DemoPreset {
  id: string;
  mode: WorkspaceMode;
  role: WorkspaceRole;
  title: string;
  languageHint: string;
  transcript: string;
}

export interface TeamSeatMember {
  id: string;
  name: string;
  role: WorkspaceRole;
  mode: WorkspaceMode;
  location: string;
  dailyWords: number;
  matchRate: number;
  minutesSaved: number;
  logsToday: number;
}
