export type SourceId = 'CRM_1_NEW' | 'CRM_2_MID' | 'CRM_3_OLD' | string;

export type EvidenceLayer =
  | 'internal_crm'
  | 'internal_team_comment'
  | 'external_market'
  | 'ai_inference'
  | 'management_assumption';

export type PeriodId = 'P1' | 'P2' | 'P3' | 'UNKNOWN';

export type CanonicalService =
  | 'job_offer_international'
  | 'iran_technical_mentorship'
  | 'bootcamp_private_or_semi'
  | 'work_experience_verification'
  | 'consulting_assessment'
  | 'business_internationalization'
  | 'internship_request'
  | 'other_or_unknown';

export type CanonicalStage =
  | 'new_inquiry'
  | 'evaluation_pending'
  | 'session_or_interview'
  | 'proposal_or_contract'
  | 'paid_or_active'
  | 'follow_up_or_postponed'
  | 'not_fit_or_disqualified'
  | 'canceled_or_closed'
  | 'unknown';

export type PaymentStatus =
  | 'paid'
  | 'partial_or_installment'
  | 'unpaid_or_not_converted'
  | 'canceled'
  | 'unknown';

export interface SheetCommentItem {
  commentId: string;
  sourceId: SourceId;
  spreadsheetName: string;
  tabName: string;
  rowNumber: number | null;
  cellRef: string | null;
  linkedRecordId: string | null;
  isLinked: boolean;
  author: string;
  createdTime: string;
  modifiedTime?: string;
  resolved: boolean;
  content: string;
  replies: Array<{
    author: string;
    createdTime: string;
    content: string;
  }>;
  textCategory: 'internal_team_comment' | 'cell_note';
}

export interface CanonicalRecord {
  recordId: string;
  personKey: string;
  sourceId: SourceId;
  sourceLabel: string;
  spreadsheetName: string;
  tabName: string;
  sectionName: string;
  rowNumber: number;
  rawDate: string;
  normalizedDate: string | null; // YYYY-MM-DD
  dateValidity: 'valid' | 'missing' | 'invalid';
  dateConfidence?: 'verified' | 'inferred_source_format' | 'ambiguous' | 'missing' | 'invalid';
  dateVerificationMethod?: string;
  periodId: PeriodId;
  periodLabel: string;
  acquisitionChannel: string;
  rawService: string;
  canonicalService: CanonicalService;
  rawStatus: string;
  flowStatus: string;
  canonicalStage: CanonicalStage;
  paymentStatus: PaymentStatus;
  paymentAmountNumeric: number | null;
  priceAmountNumeric: number | null;
  currency: 'Toman' | 'IRR' | 'EUR' | 'USD' | 'Unknown';
  advisor: string;
  score: string;
  ageGroup: string;
  experienceLevel: string;
  specialtyDomain: string;
  languageLevel: string;
  customerStatements: Array<{
    field: string;
    text: string;
  }>;
  internalNotes: Array<{
    field: string;
    text: string;
  }>;
  linkedComments: SheetCommentItem[];
  detectedNeeds: string[];
  detectedObjections: string[];
  personaId: string;
  duplicateGroupSize: number;
  matchConfidence: 'unique' | 'high_email_or_phone' | 'low_name_only' | 'no_identifier';
}

export interface SourceInventoryItem {
  sourceId: SourceId;
  sourceUrl: string;
  spreadsheetName: string;
  tabName: string;
  sheetId: string;
  approxRows: number;
  columns: string[];
  dateCoverage: string;
  schemaNotes: string;
  accessStatus: 'snapshot_loaded' | 'live_oauth_synced' | 'partial_no_comments' | 'error';
  dataOrigin: 'snapshot' | 'live_google_sheets' | 'uploaded_file';
  retrievedAt: string;
  commentsCount: number;
  notesCount: number;
  spreadsheetLocale?: string;
  errorMessage?: string;
}

export interface DataValidationSummary {
  totalRawRows: number;
  validDatedRows: number;
  missingDateRows: number;
  invalidDateRows: number;
  inferredFormatDates?: number;
  ambiguousDates?: number;
  missingIdentifierRows: number;
  missingStatusRows: number;
  blankPaymentRows: number;
  duplicateRawRows: number;
  uniquePeople: number;
  lowConfidenceMatches: number;
  unlinkedCommentsCount: number;
  warnings: string[];
}

export interface SchemaMappingConfig {
  serviceMappings: Record<string, CanonicalService>;
  statusMappings: Record<string, { stage: CanonicalStage; payment: PaymentStatus }>;
  periodBoundaries: {
    p1Label: string;
    p1Start: string;
    p1End: string;
    p2Label: string;
    p2Start: string;
    p2End: string;
    p3Label: string;
    p3Start: string;
    p3End: string;
  };
}

export interface MarketIndicator {
  indicator_id: string;
  indicator_name: string;
  category: string;
  country: string;
  period_start: string;
  period_end: string;
  value: string;
  unit: string;
  previous_value: string;
  source_url: string;
  source_title: string;
  publication_date: string;
  confidence: string;
  notes: string;
}

export interface MarketSegment {
  segment_id: string;
  segment_name: string;
  description: string;
  goals: string;
  major_pains: string;
  affordability: string;
  purchase_barriers: string;
  purchase_triggers: string;
  evidence_level: string;
  source_refs: string;
}

export interface MarketOpportunity {
  opportunity_id: string;
  opportunity_name: string;
  target_segment: string;
  problem: string;
  desired_outcome: string;
  demand_score: number;
  urgency_score: number;
  willingness_to_pay_score: number;
  reachability_score: number;
  outcome_score: number;
  format_fit_score: number;
  market_fit_score: number;
  mentor_supply_score: number;
  total_score: number;
  evidence_level: string;
  risks: string;
  source_refs: string;
}

export interface CompetitorBenchmark {
  competitor_id: string;
  provider: string;
  offering_name: string;
  target_segment: string;
  category: string;
  duration: string;
  format: string;
  advertised_price: string;
  currency: string;
  installment: string;
  outcome: string;
  source_url: string;
  access_date: string;
  evidence_type: string;
}

export interface CustomerLanguageItem {
  quote_id: string;
  segment_id: string;
  problem_theme: string;
  anonymized_quote: string;
  source_url: string;
  publication_date: string;
  context: string;
  evidence_level: string;
}

export interface MarketResearchBundle {
  loadedAt: string;
  sourceName: string;
  indicators: MarketIndicator[];
  segments: MarketSegment[];
  opportunities: MarketOpportunity[];
  competitors: CompetitorBenchmark[];
  customerLanguage: CustomerLanguageItem[];
  bundleJson: {
    research_metadata?: Record<string, string>;
    current_market_context?: {
      cpi_index_mehr_1405?: number;
      base_year?: number;
      macro_summary?: string;
      dominant_payment_models?: string[];
    };
    time_periods?: Array<{
      period_id: string;
      name: string;
      start_date: string;
      end_date: string;
      characteristics: string;
    }>;
    ranked_opportunity_recommendations?: Array<{
      rank: number;
      opportunity_id: string;
      score: number;
      verdict: string;
      action: string;
    }>;
    data_limitations?: string[];
  };
}

export interface OpportunityWeights {
  demand: number; // default 20
  urgency: number; // default 15
  willingnessToPay: number; // default 30
  marketRelevance: number; // default 10
  reachability: number; // default 15
  measurableOutcome: number; // default 5
  deliveryFeasibility: number; // default 5
  mentorAvailability: number; // default 0
}

export interface PersonAggregateProfile {
  personKey: string;
  primaryPersonaId: string;
  distinctPersonas: string[];
  isCrossPersonaDuplicate: boolean;
  recordCount: number;
  secondaryNeeds: string[];
  serviceHistory: Array<{
    recordId: string;
    sourceId: SourceId;
    normalizedDate: string | null;
    rawDate: string;
    rawService: string;
    canonicalService: CanonicalService;
    rawStatus: string;
    canonicalStage: CanonicalStage;
    paymentStatus: PaymentStatus;
    personaId: string;
  }>;
  hasConfirmedPayment: boolean;
}

export interface WtpEvidenceBreakdown {
  abilityToPayEvidence: string;
  willingnessToPayEvidence: string;
  priceAcceptanceEvidence: string;
  confirmedPaymentEvidence: string;
  wtpConfidence: 'low' | 'moderate' | 'high';
  commerciallyValidated: boolean;
  originalWeightedScore: number;
  evidenceAdjustedScore: number;
  evidenceConfidenceLabelFa: string;
  paymentConfidenceLabelFa: string;
  executionGateFa: string;
  validationQuestionsFa: string[];
}

export interface GlobalFilters {
  dateFrom: string;
  dateTo: string;
  periodId: PeriodId | 'ALL';
  sourceId: SourceId | 'ALL';
  tabName: string | 'ALL';
  service: CanonicalService | 'ALL';
  personaId: string | 'ALL';
  paymentStatus: PaymentStatus | 'ALL';
  stage: CanonicalStage | 'ALL';
  channel: string | 'ALL';
  searchQuery: string;
}

export interface SnapshotVersion {
  versionId: string;
  createdAt: string;
  label: string;
  dataOrigin: 'snapshot' | 'live_google_sheets' | 'uploaded_file';
  totalRawRecords: number;
  uniquePeople: number;
  paidOrActiveCount: number;
  commentsCount: number;
}

export interface DashboardPayload {
  records: CanonicalRecord[];
  inventory: SourceInventoryItem[];
  validation: DataValidationSummary;
  unlinkedComments: SheetCommentItem[];
  market: MarketResearchBundle;
  mappingConfig: SchemaMappingConfig;
  snapshotHistory: SnapshotVersion[];
  activeSnapshot: SnapshotVersion;
  sheetUrls: {
    crm1: string;
    crm2: string;
    crm3: string;
  };
}
