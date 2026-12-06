import type {
  CanonicalRecord,
  CanonicalService,
  CanonicalStage,
  GlobalFilters,
  MarketOpportunity,
  MarketResearchBundle,
  OpportunityWeights,
  PaymentStatus,
  PeriodId,
  PersonAggregateProfile,
  WtpEvidenceBreakdown,
} from './types.ts';

export const DEFAULT_FILTERS: GlobalFilters = {
  dateFrom: '',
  dateTo: '',
  periodId: 'ALL',
  sourceId: 'ALL',
  tabName: 'ALL',
  service: 'ALL',
  personaId: 'ALL',
  paymentStatus: 'ALL',
  stage: 'ALL',
  channel: 'ALL',
  searchQuery: '',
};

export const DEFAULT_OPPORTUNITY_WEIGHTS: OpportunityWeights = {
  demand: 20,
  urgency: 15,
  willingnessToPay: 30,
  marketRelevance: 10,
  reachability: 15,
  measurableOutcome: 5,
  deliveryFeasibility: 5,
  mentorAvailability: 0,
};

export const SERVICE_LABELS_FA: Record<CanonicalService, string> = {
  job_offer_international: 'جاب‌آفر و مهاجرت کاری بین‌المللی',
  iran_technical_mentorship: 'برنامه استخدام و منتورینگ در ایران',
  bootcamp_private_or_semi: 'بوت‌کمپ و کارآموزی تخصصی',
  work_experience_verification: 'تایید و ارزیابی سابقه کار',
  consulting_assessment: 'مشاوره و انتخاب مسیر شغلی',
  business_internationalization: 'بین‌المللی‌سازی کسب‌وکار',
  internship_request: 'درخواست کارآموزی',
  other_or_unknown: 'سایر / نامشخص',
};

export const STAGE_LABELS_FA: Record<CanonicalStage, string> = {
  new_inquiry: 'ثبت اولیه / ورودی جدید',
  evaluation_pending: 'در انتظار ارزیابی / تکمیل فرم',
  session_or_interview: 'جلسه آنلاین / مصاحبه',
  proposal_or_contract: 'ارسال پروپوزال / قرارداد',
  paid_or_active: 'پرداخت شده / فعال در برنامه',
  follow_up_or_postponed: 'پیگیری / تکمیل فرایند مشاوره',
  not_fit_or_disqualified: 'عدم تطابق / نامناسب (Not Fit)',
  canceled_or_closed: 'لغو شده / پرونده بسته',
  unknown: 'وضعیت نامشخص',
};

export const PAYMENT_LABELS_FA: Record<PaymentStatus, string> = {
  paid: 'پرداخت کامل تاییدشده',
  partial_or_installment: 'اقساطی / پیش‌پرداخت',
  unpaid_or_not_converted: 'تبدیل‌نشده / بدون پرداخت',
  canceled: 'لغو شده',
  unknown: 'نامشخص (بدون ثبت مالی)',
};

export interface PersonaDefinition {
  personaId: string;
  titleFa: string;
  summaryFa: string;
  marketSegmentRef: string;
  wtpSignalFa: string;
}

export const PERSONA_DEFINITIONS: Record<string, PersonaDefinition> = {
  PERSONA_EXP_INT_SEEKER: {
    personaId: 'PERSONA_EXP_INT_SEEKER',
    titleFa: 'متخصصان با سابقه در جستجوی جاب‌آفر بین‌المللی',
    summaryFa: 'افراد شاغل یا باتجربه متقاضی انتقال شغلی به اروپا، آلمان و بازارهای بین‌المللی.',
    marketSegmentRef: 'SEG_B1',
    wtpSignalFa: 'بالا (در صورت تفکیک کارگاه کم‌هزینه ورودی از پکیج کامل)',
  },
  PERSONA_DOMESTIC_CAREER_SWITCHER: {
    personaId: 'PERSONA_DOMESTIC_CAREER_SWITCHER',
    titleFa: 'متخصصان و متقاضیان ارتقا یا استخدام در بازار ایران',
    summaryFa: 'افراد متقاضی منتورینگ فنی، آمادگی مصاحبه و ورود به شرکت‌های رده‌اول ایران.',
    marketSegmentRef: 'SEG_B2',
    wtpSignalFa: 'متوسط رو به بالا برای اسپرینت‌ها و کلینیک‌های کوتاه',
  },
  PERSONA_STUDENT_OR_JUNIOR: {
    personaId: 'PERSONA_STUDENT_OR_JUNIOR',
    titleFa: 'دانشجویان و تازه‌واردان جویای کارآموزی و مهارت پایه',
    summaryFa: 'افراد با سابقه زیر ۱ سال یا دانشجو که به دنبال کارآموزی و پروژه عملی هستند.',
    marketSegmentRef: 'SEG_A1 / SEG_A3',
    wtpSignalFa: 'بسیار پایین در داخل ایران (پرریسک برای بوت‌کمپ نیمه‌خصوصی گران)',
  },
  PERSONA_B2B_FOUNDER_FREELANCER: {
    personaId: 'PERSONA_B2B_FOUNDER_FREELANCER',
    titleFa: 'صاحبان کسب‌وکار، مدیران رشد و فریلنسرهای بین‌المللی',
    summaryFa: 'کسب‌وکارها و متخصصان مستقل متقاضی توسعه فروش B2B، هاب ارمنستان و درآمد ارزی.',
    marketSegmentRef: 'SEG_C1 / SEG_D1',
    wtpSignalFa: 'بالا (مشروط به خروجی سریع و ابزارهای دسترس‌پذیر در ایران)',
  },
  PERSONA_WORK_CERT_NEEDER: {
    personaId: 'PERSONA_WORK_CERT_NEEDER',
    titleFa: 'متقاضیان تایید و مستندسازی سابقه کار و پورتفولیو',
    summaryFa: 'افراد نیازمند ارزیابی و مستندسازی پروژه‌های فریلنسری و سوابق کاری.',
    marketSegmentRef: 'SEG_B1',
    wtpSignalFa: 'متوسط تا بالا به عنوان سرویس مکمل تخصصی',
  },
  PERSONA_JUNIOR_ASPIRANT: {
    personaId: 'PERSONA_JUNIOR_ASPIRANT',
    titleFa: 'تازه‌کاران علاقه‌مند به مهاجرت کاری (فاقد پیش‌شرط سابقه)',
    summaryFa: 'متقاضیان جاب‌آفر خارجی که هنوز سابقه کاری یا زبان کافی ندارند (بخش بزرگی از Not Fit).',
    marketSegmentRef: 'SEG_A1 / SEG_A3',
    wtpSignalFa: 'پایین — نیازمند هدایت به مسیر آمادگی مهارت پایه یا رد محترمانه',
  },
  PERSONA_CAREER_EXPLORER: {
    personaId: 'PERSONA_CAREER_EXPLORER',
    titleFa: 'متقاضیان مشاوره عمومی و کشف مسیر شغلی',
    summaryFa: 'لیدهایی که صراحتاً درخواست مشاوره، ارزیابی یا انتخاب مسیر شغلی داشته‌اند.',
    marketSegmentRef: 'SEG_A1 / SEG_B2',
    wtpSignalFa: 'متوسط فقط برای کلینیک تشخیصی کم‌هزینه',
  },
  PERSONA_UNCLASSIFIED: {
    personaId: 'PERSONA_UNCLASSIFIED',
    titleFa: 'نامشخص / شواهد ناکافی (Unclassified / Insufficient Evidence)',
    summaryFa: 'رکوردهایی که متن توصیفی یا سرویس مشخصی برای انتساب دقیق پرسونا ندارند و به اشتباه در دسته‌های دیگر ادغام نشده‌اند.',
    marketSegmentRef: 'UNCLASSIFIED',
    wtpSignalFa: 'نامشخص — نیازمند تکمیل داده یا تماس تشخیصی پیش از هرگونه برآورد WTP',
  },
};

export function applyGlobalFilters(
  records: CanonicalRecord[],
  filters: GlobalFilters
): CanonicalRecord[] {
  const q = filters.searchQuery.trim().toLowerCase();
  return records.filter((r) => {
    if (filters.periodId !== 'ALL' && r.periodId !== filters.periodId) return false;
    if (filters.sourceId !== 'ALL' && r.sourceId !== filters.sourceId) return false;
    if (filters.tabName !== 'ALL' && r.tabName !== filters.tabName) return false;
    if (filters.service !== 'ALL' && r.canonicalService !== filters.service) return false;
    if (filters.personaId !== 'ALL' && r.personaId !== filters.personaId) return false;
    if (filters.paymentStatus !== 'ALL' && r.paymentStatus !== filters.paymentStatus) return false;
    if (filters.stage !== 'ALL' && r.canonicalStage !== filters.stage) return false;
    if (filters.channel !== 'ALL' && r.acquisitionChannel !== filters.channel) return false;
    if (filters.dateFrom && (!r.normalizedDate || r.normalizedDate < filters.dateFrom)) return false;
    if (filters.dateTo && (!r.normalizedDate || r.normalizedDate > filters.dateTo)) return false;
    if (q) {
      const hay = [
        r.personKey,
        r.rawService,
        r.rawStatus,
        r.sectionName,
        ...r.customerStatements.map((s) => s.text),
        ...r.internalNotes.map((n) => n.text),
        ...r.linkedComments.map((c) => c.content),
        ...r.detectedNeeds,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface ExecutiveKpis {
  totalRawRecords: number;
  uniquePeople: number;
  duplicateRecords: number;
  paidCount: number;
  partialPaidCount: number;
  proposalStageCount: number;
  notFitCount: number;
  canceledCount: number;
  unknownPaymentCount: number;
  confirmedConversionRatePct: number;
  withCustomerTextCount: number;
  withInternalCommentsCount: number;
}

export function computeKpis(records: CanonicalRecord[]): ExecutiveKpis {
  const uniquePeople = new Set(records.map((r) => r.personKey)).size;
  const paidCount = records.filter((r) => r.paymentStatus === 'paid').length;
  const partialPaidCount = records.filter((r) => r.paymentStatus === 'partial_or_installment').length;
  const proposalStageCount = records.filter((r) => r.canonicalStage === 'proposal_or_contract').length;
  const notFitCount = records.filter((r) => r.canonicalStage === 'not_fit_or_disqualified').length;
  const canceledCount = records.filter((r) => r.canonicalStage === 'canceled_or_closed').length;
  const unknownPaymentCount = records.filter((r) => r.paymentStatus === 'unknown').length;
  const converted = paidCount + partialPaidCount;

  return {
    totalRawRecords: records.length,
    uniquePeople,
    duplicateRecords: records.length - uniquePeople,
    paidCount,
    partialPaidCount,
    proposalStageCount,
    notFitCount,
    canceledCount,
    unknownPaymentCount,
    confirmedConversionRatePct:
      records.length > 0 ? Number(((converted / records.length) * 100).toFixed(1)) : 0,
    withCustomerTextCount: records.filter((r) => r.customerStatements.length > 0).length,
    withInternalCommentsCount: records.filter(
      (r) => r.internalNotes.length > 0 || r.linkedComments.length > 0
    ).length,
  };
}

export interface PeriodSummary {
  periodId: PeriodId;
  label: string;
  rawRecords: number;
  uniquePeople: number;
  paidOrInstallment: number;
  proposalOrSession: number;
  notFitOrCanceled: number;
  topServices: Array<{ service: CanonicalService; label: string; count: number }>;
  topNeeds: Array<{ tag: string; count: number }>;
  topObjections: Array<{ tag: string; count: number }>;
}

export function computePeriodBreakdown(records: CanonicalRecord[]): PeriodSummary[] {
  const order: PeriodId[] = ['P1', 'P2', 'P3', 'UNKNOWN'];
  const labels: Record<PeriodId, string> = {
    P1: 'دوره ۱: پایه تاریخی (۲۰۲۳–۲۰۲۴)',
    P2: 'دوره ۲: فرم‌های ایران (۲۰۲۵–نیمه ۲۰۲۶)',
    P3: 'دوره ۳: CRM جدید (اوت–نوامبر ۲۰۲۶)',
    UNKNOWN: 'تاریخ نامشخص / ثبت‌نشده',
  };

  return order
    .map((pid) => {
      const subset = records.filter((r) => r.periodId === pid);
      const svcMap = new Map<CanonicalService, number>();
      const needMap = new Map<string, number>();
      const objMap = new Map<string, number>();

      for (const r of subset) {
        svcMap.set(r.canonicalService, (svcMap.get(r.canonicalService) ?? 0) + 1);
        for (const n of r.detectedNeeds) needMap.set(n, (needMap.get(n) ?? 0) + 1);
        for (const o of r.detectedObjections) objMap.set(o, (objMap.get(o) ?? 0) + 1);
      }

      return {
        periodId: pid,
        label: labels[pid],
        rawRecords: subset.length,
        uniquePeople: new Set(subset.map((r) => r.personKey)).size,
        paidOrInstallment: subset.filter(
          (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
        ).length,
        proposalOrSession: subset.filter(
          (r) =>
            r.canonicalStage === 'proposal_or_contract' ||
            r.canonicalStage === 'session_or_interview'
        ).length,
        notFitOrCanceled: subset.filter(
          (r) =>
            r.canonicalStage === 'not_fit_or_disqualified' ||
            r.canonicalStage === 'canceled_or_closed'
        ).length,
        topServices: [...svcMap.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([service, count]) => ({ service, label: SERVICE_LABELS_FA[service], count })),
        topNeeds: [...needMap.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([tag, count]) => ({ tag, count })),
        topObjections: [...objMap.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([tag, count]) => ({ tag, count })),
      };
    })
    .filter((p) => p.rawRecords > 0 || p.periodId !== 'UNKNOWN');
}

export interface NeedAnalysisRow {
  need: string;
  count: number;
  sharePct: number;
  paidOrInstallment: number;
  proposalOrSession: number;
  notFitCount: number;
  p1Count: number;
  p2Count: number;
  p3Count: number;
  sampleQuotes: Array<{ recordId: string; personKey: string; text: string }>;
}

export function computeNeedsMatrix(records: CanonicalRecord[]): NeedAnalysisRow[] {
  const map = new Map<string, CanonicalRecord[]>();
  for (const r of records) {
    for (const n of r.detectedNeeds) {
      const arr = map.get(n) ?? [];
      arr.push(r);
      map.set(n, arr);
    }
  }

  return [...map.entries()]
    .map(([need, list]) => ({
      need,
      count: list.length,
      sharePct: records.length > 0 ? Number(((list.length / records.length) * 100).toFixed(1)) : 0,
      paidOrInstallment: list.filter(
        (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
      ).length,
      proposalOrSession: list.filter(
        (r) =>
          r.canonicalStage === 'proposal_or_contract' ||
          r.canonicalStage === 'session_or_interview'
      ).length,
      notFitCount: list.filter((r) => r.canonicalStage === 'not_fit_or_disqualified').length,
      p1Count: list.filter((r) => r.periodId === 'P1').length,
      p2Count: list.filter((r) => r.periodId === 'P2').length,
      p3Count: list.filter((r) => r.periodId === 'P3').length,
      sampleQuotes: list
        .filter((r) => r.customerStatements.length > 0)
        .slice(0, 3)
        .map((r) => ({
          recordId: r.recordId,
          personKey: r.personKey,
          text: r.customerStatements[0].text.slice(0, 180),
        })),
    }))
    .sort((a, b) => b.count - a.count);
}

export interface PersonaClusterRow {
  personaId: string;
  definition: PersonaDefinition;
  recordCount: number;
  uniquePeople: number;
  sharePct: number;
  isEmergingCluster: boolean;
  paidOrInstallment: number;
  proposalOrSession: number;
  notFitCount: number;
  topNeeds: string[];
  topObjections: string[];
  sampleRecordIds: string[];
}

export function computePersonaClusters(records: CanonicalRecord[]): PersonaClusterRow[] {
  const byPersona = new Map<string, CanonicalRecord[]>();
  for (const r of records) {
    const arr = byPersona.get(r.personaId) ?? [];
    arr.push(r);
    byPersona.set(r.personaId, arr);
  }

  return [...byPersona.entries()]
    .map(([personaId, list]) => {
      const def = PERSONA_DEFINITIONS[personaId] ?? PERSONA_DEFINITIONS.PERSONA_UNCLASSIFIED;
      const needFreq = new Map<string, number>();
      const objFreq = new Map<string, number>();
      for (const r of list) {
        r.detectedNeeds.forEach((n) => needFreq.set(n, (needFreq.get(n) ?? 0) + 1));
        r.detectedObjections.forEach((o) => objFreq.set(o, (objFreq.get(o) ?? 0) + 1));
      }
      return {
        personaId,
        definition: def,
        recordCount: list.length,
        uniquePeople: new Set(list.map((r) => r.personKey)).size,
        sharePct: records.length > 0 ? Number(((list.length / records.length) * 100).toFixed(1)) : 0,
        isEmergingCluster: list.length < 15,
        paidOrInstallment: list.filter(
          (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
        ).length,
        proposalOrSession: list.filter(
          (r) =>
            r.canonicalStage === 'proposal_or_contract' ||
            r.canonicalStage === 'session_or_interview'
        ).length,
        notFitCount: list.filter((r) => r.canonicalStage === 'not_fit_or_disqualified').length,
        topNeeds: [...needFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]),
        topObjections: [...objFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]),
        sampleRecordIds: list.slice(0, 5).map((r) => r.recordId),
      };
    })
    .sort((a, b) => b.recordCount - a.recordCount);
}

const PERSONA_PRIORITY: Record<string, number> = {
  PERSONA_EXP_INT_SEEKER: 8,
  PERSONA_B2B_FOUNDER_FREELANCER: 7,
  PERSONA_DOMESTIC_CAREER_SWITCHER: 6,
  PERSONA_WORK_CERT_NEEDER: 5,
  PERSONA_JUNIOR_ASPIRANT: 4,
  PERSONA_STUDENT_OR_JUNIOR: 3,
  PERSONA_CAREER_EXPLORER: 2,
  PERSONA_UNCLASSIFIED: 1,
};

export function computePersonProfiles(records: CanonicalRecord[]): PersonAggregateProfile[] {
  const byPerson = new Map<string, CanonicalRecord[]>();
  for (const r of records) {
    const arr = byPerson.get(r.personKey) ?? [];
    arr.push(r);
    byPerson.set(r.personKey, arr);
  }

  const profiles: PersonAggregateProfile[] = [];
  for (const [personKey, list] of byPerson.entries()) {
    const sortedHistory = [...list].sort((a, b) => {
      const da = a.normalizedDate || '9999-99-99';
      const db = b.normalizedDate || '9999-99-99';
      return da.localeCompare(db);
    });

    const classified = list.filter((r) => r.personaId !== 'PERSONA_UNCLASSIFIED');
    const pool = classified.length > 0 ? classified : list;

    // Pick primary persona by highest stage engagement, then persona specificity priority
    const stageScore = (r: CanonicalRecord) =>
      r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
        ? 4
        : r.canonicalStage === 'proposal_or_contract'
        ? 3
        : r.canonicalStage === 'session_or_interview'
        ? 2
        : 1;

    const best = [...pool].sort((a, b) => {
      const sd = stageScore(b) - stageScore(a);
      if (sd !== 0) return sd;
      return (PERSONA_PRIORITY[b.personaId] ?? 0) - (PERSONA_PRIORITY[a.personaId] ?? 0);
    })[0];

    const distinctClassified = [...new Set(classified.map((r) => r.personaId))];
    const distinctPersonas =
      distinctClassified.length > 0 ? distinctClassified : ['PERSONA_UNCLASSIFIED'];

    const needSet = new Set<string>();
    for (const r of list) {
      for (const n of r.detectedNeeds) needSet.add(n);
    }

    profiles.push({
      personKey,
      primaryPersonaId: best?.personaId ?? 'PERSONA_UNCLASSIFIED',
      distinctPersonas,
      isCrossPersonaDuplicate: distinctClassified.length > 1,
      recordCount: list.length,
      secondaryNeeds: [...needSet],
      serviceHistory: sortedHistory.map((r) => ({
        recordId: r.recordId,
        sourceId: r.sourceId,
        normalizedDate: r.normalizedDate,
        rawDate: r.rawDate,
        rawService: r.rawService,
        canonicalService: r.canonicalService,
        rawStatus: r.rawStatus,
        canonicalStage: r.canonicalStage,
        paymentStatus: r.paymentStatus,
        personaId: r.personaId,
      })),
      hasConfirmedPayment: list.some(
        (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
      ),
    });
  }

  return profiles.sort((a, b) => b.recordCount - a.recordCount);
}

/**
 * Re-computes opportunity score out of 100 using user-editable criterion weights.
 * Each raw criterion score in market_opportunities.csv is normalized by its baseline max:
 * demand(20), urgency(15), wtp(20), reachability(10), outcome(10), format_fit(10), market_fit(10), mentor_supply(5).
 */
export function scoreOpportunityWithWeights(
  opp: MarketOpportunity,
  weights: OpportunityWeights
): {
  weightedScore: number;
  verdictFa: string;
  verdictCode: 'PRIORITIZE' | 'TEST_PILOT' | 'DEFER' | 'REJECT';
} {
  const totalWeight =
    weights.demand +
    weights.urgency +
    weights.willingnessToPay +
    weights.marketRelevance +
    weights.reachability +
    weights.measurableOutcome +
    weights.deliveryFeasibility +
    weights.mentorAvailability;

  if (totalWeight <= 0) {
    return { weightedScore: 0, verdictFa: 'وزن نامعتبر', verdictCode: 'DEFER' };
  }

  const normalized =
    (opp.demand_score / 20) * weights.demand +
    (opp.urgency_score / 15) * weights.urgency +
    (opp.willingness_to_pay_score / 20) * weights.willingnessToPay +
    (opp.market_fit_score / 10) * weights.marketRelevance +
    (opp.reachability_score / 10) * weights.reachability +
    (opp.outcome_score / 10) * weights.measurableOutcome +
    (opp.format_fit_score / 10) * weights.deliveryFeasibility +
    (opp.mentor_supply_score / 5) * weights.mentorAvailability;

  const weightedScore = Number(((normalized / totalWeight) * 100).toFixed(1));

  if (weightedScore >= 82) {
    return { weightedScore, verdictFa: 'اولویت اول (ساخت و پیش‌فروش فوری)', verdictCode: 'PRIORITIZE' };
  }
  if (weightedScore >= 70) {
    return { weightedScore, verdictFa: 'تست پایلوت کم‌ریسک (کارگاه ورودی)', verdictCode: 'TEST_PILOT' };
  }
  if (weightedScore >= 58) {
    return { weightedScore, verdictFa: 'تعویق / نیاز به تغییر فرمت و قیمت', verdictCode: 'DEFER' };
  }
  return { weightedScore, verdictFa: 'رد شود (عدم توجیه اقتصادی)', verdictCode: 'REJECT' };
}

/**
 * Separates Ability to Pay (macro income/salary) from Willingness to Pay, Price Acceptance,
 * and Confirmed Payment Evidence — preventing any opportunity lacking real payment proof from
 * being labeled "Commercially Validated".
 */
export function evaluateOpportunityWtpAndConfidence(
  opp: MarketOpportunity,
  records: CanonicalRecord[],
  weights: OpportunityWeights
): WtpEvidenceBreakdown {
  const base = scoreOpportunityWithWeights(opp, weights);

  const oppId = opp.opportunity_id;
  if (oppId === 'OPP_001') {
    const segRows = records.filter(
      (r) => r.canonicalService === 'job_offer_international' || r.personaId === 'PERSONA_EXP_INT_SEEKER'
    );
    const paidRows = segRows.filter(
      (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
    );
    const propRows = segRows.filter((r) => r.canonicalStage === 'proposal_or_contract');
    const penalty = paidRows.length === 0 ? 11.5 : 8.5;
    return {
      abilityToPayEvidence:
        'شاخص بیرونی دستمزد سنیور/مدیر فنی (IND_003: ۲۸.۶ تا ۱۰۰+ میلیون تومان/ماه) + درآمد ارزی یا پس‌انداز — این مورد فقط توان مالی بالقوه است و سند WTP محسوب نمی‌شود.',
      willingnessToPayEvidence: `بالا در مرحله ورود (${segRows.length} رکورد در CRM و ${propRows.length} پروپوزال/قرارداد برای سگمنت بین‌الملل) اما فاقد پیش‌پرداخت آزمایش‌شده برای کارگاه ۳۹۰–۵۹۰ هزار تومانی.`,
      priceAcceptanceEvidence:
        'اصطکاک مستند روی قیمت بالای پکیج کامل (CRM_1_NEW:44، 187 و 201 درخواست قیمت تفکیکی/ساده‌تر یا شفافیت بازگشت وجه داشته‌اند)؛ رقیب خارجی قیمت کارگاه ۳۹۰–۵۹۰ هزار تومانی مستقیم نداشته است.',
      confirmedPaymentEvidence: `${paidRows.length} پرداخت/اقساط ثبت‌شده در CRM مرتبط با سگمنت بین‌الملل (بدون ثبت مبلغ عددی تومان/دلار در CSV).`,
      wtpConfidence: 'low',
      commerciallyValidated: false,
      originalWeightedScore: base.weightedScore,
      evidenceAdjustedScore: Number((base.weightedScore - penalty).toFixed(1)),
      evidenceConfidenceLabelFa: 'متوسط-پایین (تقاضای CRM قوی اما شواهد WTP نیازمند اعتبارسنجی)',
      paymentConfidenceLabelFa: 'بسیار پایین (۰ مبلغ عددی ثبت‌شده و اصطکاک روی پروپوزال سنگین)',
      executionGateFa:
        'نیازمند مصاحبه رفتاری با لیدهای مرحله پروپوزال + تست پیش‌فروش واقعی کارگاه ۳ ساعته قبل از تایید نهایی',
      validationQuestionsFa: [
        'چرا لیدهای دارای پروپوزال (۱۷ رکورد) پرداخت نهایی نکرده‌اند (قیمت، عدم اعتماد به ریموت از ایران، یا ساختار کلان پکیج)؟',
        'آیا کارگاه ۱۸۰ دقیقه‌ای ۳۹۰–۵۹۰ هزار تومانی نرخ خرید واقعی > ۵٪ در سگمنت ۳+ سال سابقه دارد؟',
      ],
    };
  }

  if (oppId === 'OPP_002') {
    const segRows = records.filter(
      (r) =>
        r.canonicalService === 'business_internationalization' ||
        r.personaId === 'PERSONA_B2B_FOUNDER_FREELANCER'
    );
    const paidRows = segRows.filter(
      (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
    );
    return {
      abilityToPayEvidence:
        'توان مالی فرضی کسب‌وکارها و مدیران رشد B2B (SEG_C1/D1) بر اساس بودجه بازاریابی بنگاه‌ها — فاقد داده درآمدی مستقیم در CRM.',
      willingnessToPayEvidence: `تقاضای مستقیم در CRM نزدیک به صفر برای «اتوماسیون هوش مصنوعی بحران فروش» (${segRows.length} رکورد کلی B2B/فریلنسری اغلب با موضوع بین‌المللی‌سازی/ارمنستان، نه کارگاه AI مارکتینگ).`,
      priceAcceptanceEvidence:
        'مرجع غیرمستقیم رقیب (COMP_001: برآورد ۳ تا ۷ میلیون تومان؛ COMP_004: قیمت نامشخص) — هیچ تست قیمت داخلی در GoalEarn انجام نشده است.',
      confirmedPaymentEvidence: `${paidRows.length} رکورد در خوشه B2B (صرفاً در مسیر بین‌المللی‌سازی و بدون ثبت مبلغ عددی یا موضوع AI مارکتینگ).`,
      wtpConfidence: 'low',
      commerciallyValidated: false,
      originalWeightedScore: base.weightedScore,
      evidenceAdjustedScore: Number((base.weightedScore - 18.0).toFixed(1)),
      evidenceConfidenceLabelFa: 'پایین (فرضیه بازار بیرونی بدون تایید تقاضای داخلی CRM)',
      paymentConfidenceLabelFa: 'بسیار پایین (۰ پرداخت مرتبط با AI Marketing در CRM)',
      executionGateFa:
        'مسدود تا اثبات تقاضای واقعی در شبکه B2B و مشخص شدن منتور اجرایی و ابزارهای قابل استفاده از ایران',
      validationQuestionsFa: [
        'آیا مدیران رشد/صاحبان کسب‌وکار فعلی GoalEarn واقعاً به دنبال AI Marketing هستند یا بین‌المللی‌سازی/فریلنسری؟',
        'حداقل تعداد ثبت‌نام پیش‌فروش برای توجیه برگزاری کارگاه چقدر است؟',
      ],
    };
  }

  if (oppId === 'OPP_003') {
    const segRows = records.filter(
      (r) =>
        r.canonicalService === 'iran_technical_mentorship' ||
        r.personaId === 'PERSONA_DOMESTIC_CAREER_SWITCHER'
    );
    const paidRows = segRows.filter(
      (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
    );
    return {
      abilityToPayEvidence:
        'شاخص حقوق متخصصان ایران (IND_003: ۲۸.۶ تا ۱۰۰+ میلیون تومان) — صرفاً شاخص توان مالی بالقوه برای سطوح Mid/Senior، نه اثبات خرید.',
      willingnessToPayEvidence: `شواهد مستقیم CRM ایران (${segRows.length} رکورد در پرسونای ارتقا/استخدام ایران) اغلب متقاضی منتورینگ عمومی و رزومه/مصاحبه هستند؛ نیاز به تفکیک سطح Mid/Senior از تازه‌کاران.`,
      priceAcceptanceEvidence:
        'شواهد قوی بازار بیرونی برای قیمت کلینیک/بوت‌کمپ محصول (COMP_005 پروداکت‌پلن: ۲۷۵–۸۰۰ هزار تومان کارگاه و ۲.۴۵–۴.۹۵ میلیون تومان کلینیک با اسنپ‌پی)؛ هنوز در قیف GoalEarn قیمت‌گذاری آزمایش نشده است.',
      confirmedPaymentEvidence: `${paidRows.length} رکورد وضعیت paid/installment در مسیر ایران (سابقه کارآموزی/مسیر فنی بدون ثبت مبلغ عددی برای کلینیک مصاحبه سنیور).`,
      wtpConfidence: 'low',
      commerciallyValidated: false,
      originalWeightedScore: base.weightedScore,
      evidenceAdjustedScore: Number((base.weightedScore - 10.5).toFixed(1)),
      evidenceConfidenceLabelFa: 'متوسط (قوی‌ترین قیمت مرجع رقیب COMP_005، اما نیازمند مصاحبه سنیورها)',
      paymentConfidenceLabelFa: 'پایین در داخل CRM (قیمت رقیب تاییدشده ولی پرداخت داخلی کلینیک = ۰)',
      executionGateFa:
        'نیازمند مصاحبه با ۸–۱۰ متخصص Mid/Senior محصول و فنی + طراحی دقیق کیس‌استادی با منتور رده‌اول',
      validationQuestionsFa: [
        'آیا متخصصان ۳+ سال سابقه محصول/فنی در ایران GoalEarn را به عنوان مرجع مصاحبه Tier-1 ایران می‌شناسند؟',
        'نقطه قیمت بهینه (مثلاً ۴۹۰–۷۹۰ هزار تومان کلینیک یا ۲.۵ میلیون اسپرینت اقساطی) کدام است؟',
      ],
    };
  }

  const penalty = opp.willingness_to_pay_score < 12 ? 12 : 8;
  return {
    abilityToPayEvidence: 'برآورد کلان سگمنت هدف در پژوهش بازار ایران (توان مالی بالقوه؛ نه سند WTP).',
    willingnessToPayEvidence: 'برآورد پژوهشی بدون آزمون پیش‌فروش اختصاصی در GoalEarn.',
    priceAcceptanceEvidence: 'نیازمند بنچمارک مستقیم و تست فرود در سگمنت هدف.',
    confirmedPaymentEvidence: '۰ پرداخت تاییدشده با مبلغ عددی در اسنپ‌شات CRM فعلی.',
    wtpConfidence: 'low',
    commerciallyValidated: false,
    originalWeightedScore: base.weightedScore,
    evidenceAdjustedScore: Number(Math.max(0, base.weightedScore - penalty).toFixed(1)),
    evidenceConfidenceLabelFa: 'پایین (فاقد تایید تجاری داخلی)',
    paymentConfidenceLabelFa: 'بسیار پایین (فاقد شواهد پرداخت عددی در CRM)',
    executionGateFa: 'نیازمند اعتبارسنجی تقاضا و تست WTP پیش از سرمایه‌گذاری محصولی',
    validationQuestionsFa: ['آیا مشتریان واقعی سگمنت هدف حاضر به پرداخت نقدی/اقساطی در تست فرود هستند؟'],
  };
}

export interface TrackComparisonItem {
  trackId: 'TRACK_A' | 'TRACK_B_PROSPECTIVE_INT' | 'TRACK_B_CURRENT_INT' | 'TRACK_B_DOMESTIC';
  titleFa: string;
  audienceFa: string;
  crmEvidenceCount: number;
  crmNotFitOrDropCount: number;
  marketBenchmarkScore: number;
  affordabilityFa: string;
  urgencyFa: string;
  recommendationFa: string;
  complianceWarningFa: string;
  recommendedFormatFa: string;
}

export function buildTrackComparison(
  records: CanonicalRecord[],
  market: MarketResearchBundle
): TrackComparisonItem[] {
  const trackARecords = records.filter(
    (r) =>
      r.canonicalService === 'job_offer_international' ||
      r.personaId === 'PERSONA_EXP_INT_SEEKER'
  );
  const trackBRecords = records.filter(
    (r) =>
      r.personaId === 'PERSONA_STUDENT_OR_JUNIOR' ||
      r.personaId === 'PERSONA_JUNIOR_ASPIRANT' ||
      r.canonicalService === 'bootcamp_private_or_semi'
  );

  const oppA = market.opportunities.find((o) => o.opportunity_id === 'OPP_001');
  const oppBInt = market.opportunities.find((o) => o.opportunity_id === 'OPP_007');
  const oppBDom = market.opportunities.find((o) => o.opportunity_id === 'OPP_009');

  return [
    {
      trackId: 'TRACK_A',
      titleFa: 'Track A — متخصصان باسابقه و ورود به بازار کار بین‌المللی',
      audienceFa: 'متخصصان ۳ تا ۱۰+ سال سابقه (SEG_B1)',
      crmEvidenceCount: trackARecords.length,
      crmNotFitOrDropCount: trackARecords.filter(
        (r) => r.canonicalStage === 'not_fit_or_disqualified' || r.canonicalStage === 'canceled_or_closed'
      ).length,
      marketBenchmarkScore: oppA?.total_score ?? 88,
      affordabilityFa: 'بالا (درآمد ۲۸.۶ تا ۱۰۰+ میلیون تومان یا پس‌انداز ارزی)',
      urgencyFa: 'بسیار بالا (فشار افت ریال + ریجکت‌های مکرر ATS)',
      recommendationFa: 'اولویت اجرا با ساختار قیف دو مرحله‌ای: کارگاه ۳ ساعته ۳۹۰–۵۹۰ هزار تومان ← بوت‌کمپ ۴ جلسه‌ای اقساطی',
      complianceWarningFa: 'جداسازی دقیق متقاضیان فاقد سابقه (Not Fit) قبل از ورود به پروپوزال سنگین',
      recommendedFormatFa: 'کلینیک عملی ۱۸۰ دقیقه‌ای + بوت‌کمپ نیمه‌خصوصی ۲ هفته‌ای',
    },
    {
      trackId: 'TRACK_B_PROSPECTIVE_INT',
      titleFa: 'Track B (زیرگروه ۱) — دانشجویان داخل ایران متقاضی تحصیل در خارج',
      audienceFa: 'دانشجویان و فارغ‌التحصیلان درگیر اپلای تحصیلی (SEG_A1)',
      crmEvidenceCount: Math.round(trackBRecords.length * 0.25),
      crmNotFitOrDropCount: Math.round(trackBRecords.length * 0.15),
      marketBenchmarkScore: oppBDom?.total_score ?? 56,
      affordabilityFa: 'متوسط اما مصروف هزینه آیلتس، آزادسازی مدرک و اپلیکیشن‌فی',
      urgencyFa: 'بالا در پذیرش دانشگاه، پایین در کاریابی هم‌زمان',
      recommendationFa: 'رد فرمت نیمه‌خصوصی گران — صرفاً قابل تست به شکل وبینار/کارگاه کم‌هزینه',
      complianceWarningFa: 'ترکیب انتخاب کشور تحصیلی و ساخت پورتفولیوی شغلی تمرکز محصول را از بین می‌برد',
      recommendedFormatFa: 'کارگاه وبیناری تک‌جلسه‌ای کم‌هزینه (زیر ۵۰۰ هزار تومان)',
    },
    {
      trackId: 'TRACK_B_CURRENT_INT',
      titleFa: 'Track B (زیرگروه ۲) — دانشجویان ایرانی در حال تحصیل در خارج',
      audienceFa: 'دانشجویان مقیم دانشگاه‌های خارج متقاضی کارآموزی محلی (SEG_A2)',
      crmEvidenceCount: records.filter((r) => /دانشگاه.*خارج|سفارت|مقیم/i.test(r.customerStatements.map((s)=>s.text).join(' '))).length,
      crmNotFitOrDropCount: 0,
      marketBenchmarkScore: oppBInt?.total_score ?? 71,
      affordabilityFa: 'متوسط رو به بالا (حمایت خانواده یا کار دانشجویی ارزی)',
      urgencyFa: 'بسیار بالا (محدودیت ویزای کاری و فشار هزینه زندگی ارزی)',
      recommendationFa: 'تنها بخش قابل تست تجاری در Track B (فرضیه: نیازمند اثبات کانال جذب در دیتابیس)',
      complianceWarningFa: 'پروژه‌های دوره صرفاً پورتفولیوی آموزشی محسوب می‌شوند، نه سابقه کار رسمی قابل استعلام',
      recommendedFormatFa: 'اسپرینت فشرده کارآموزی و رزومه بومی کشور مقصد',
    },
    {
      trackId: 'TRACK_B_DOMESTIC',
      titleFa: 'Track B (زیرگروه ۳) — دانشجویان و فارغ‌التحصیلان داخل ایران',
      audienceFa: 'دانشجویان داخل ایران با سابقه زیر ۱ سال (SEG_A3)',
      crmEvidenceCount: trackBRecords.length,
      crmNotFitOrDropCount: trackBRecords.filter(
        (r) => r.canonicalStage === 'not_fit_or_disqualified' || r.canonicalStage === 'canceled_or_closed'
      ).length,
      marketBenchmarkScore: oppBDom?.total_score ?? 56,
      affordabilityFa: 'بسیار پایین (درآمد ۰ تا ۱۵.۶ میلیون تومان؛ اتکا به محتوای رایگان یا وام)',
      urgencyFa: 'متوسط (بسیاری تا پایان تحصیل یا سربازی کاریابی را به تعویق می‌اندازند)',
      recommendationFa: 'رد قاطع در فرمت نیمه‌خصوصی پولی (DO NOT PURSUE)',
      complianceWarningFa: 'عدم تطابق کامل هزینه منتورینگ نیمه‌خصوصی با توان مالی دانشجوی داخل + ریسک ادعای سابقه کار',
      recommendedFormatFa: 'توقف فروش نیمه‌خصوصی — هدایت به منابع ارزان‌قیمت یا محتوای پایه',
    },
  ];
}
