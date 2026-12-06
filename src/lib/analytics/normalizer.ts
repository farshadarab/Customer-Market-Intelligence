import { isMasterHeaderRow, parseCsv, splitMasterCrmSections } from './csvParser.ts';
import type {
  CanonicalRecord,
  CanonicalService,
  CanonicalStage,
  DataValidationSummary,
  PaymentStatus,
  PeriodId,
  SchemaMappingConfig,
  SheetCommentItem,
  SourceId,
  SourceInventoryItem,
} from './types.ts';

export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Standard algorithmic Jalali (Solar Hijri) to Gregorian converter.
 */
export function jalaliToGregorian(jy: number, jm: number, jd: number): [number, number, number] {
  const gyBase = jy > 979 ? 1600 : 621;
  const jyAdj = jy > 979 ? jy - 979 : jy;
  let days =
    365 * jyAdj +
    Math.floor(jyAdj / 33) * 8 +
    Math.floor(((jyAdj % 33) + 3) / 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  let gy = gyBase + 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const salA = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 1;
  for (; gm <= 12; gm++) {
    if (gd <= salA[gm]) break;
    gd -= salA[gm];
  }
  return [gy, gm, gd];
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function isValidYmd(y: number, m: number, d: number): boolean {
  if (y < 2018 || y > 2032 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export interface ParsedDateResult {
  iso: string | null;
  validity: 'valid' | 'missing' | 'invalid';
  confidence: 'verified' | 'inferred_source_format' | 'ambiguous' | 'missing' | 'invalid';
  verificationMethod: string;
}

export function parseFlexibleDate(
  rawValue: string,
  options?: { preferMonthFirst?: boolean }
): ParsedDateResult {
  const cleaned = normalizeDigits(rawValue || '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '#ERROR!' || /^null$/i.test(cleaned)) {
    return {
      iso: null,
      validity: 'missing',
      confidence: 'missing',
      verificationMethod: 'empty_or_error_cell',
    };
  }

  // Excel serial number (e.g. 46318 -> late Oct 2026)
  if (/^\d{5}(\.\d+)?$/.test(cleaned)) {
    const serial = Number(cleaned);
    if (serial >= 40000 && serial <= 55000) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000;
      const d = new Date(utcMs);
      const iso = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
      return {
        iso,
        validity: 'valid',
        confidence: 'verified',
        verificationMethod: 'excel_serial_number',
      };
    }
  }

  // Strip trailing Persian/English time part (e.g. "2025/07/08 در 3:31 ب.ظ" or "18/10/2026 10:59:18")
  const datePartMatch = cleaned.match(/(\d{1,4})[\/\-](\d{1,2})[\/\-](\d{1,4})/);
  if (!datePartMatch) {
    return {
      iso: null,
      validity: 'invalid',
      confidence: 'invalid',
      verificationMethod: 'unrecognized_date_pattern',
    };
  }

  const p1 = Number(datePartMatch[1]);
  const p2 = Number(datePartMatch[2]);
  const p3 = Number(datePartMatch[3]);

  // YYYY/MM/DD or YYYY-MM-DD (Gregorian or Jalali)
  if (datePartMatch[1].length === 4) {
    if (p1 >= 1380 && p1 <= 1450) {
      if (p2 >= 1 && p2 <= 12 && p3 >= 1 && p3 <= 31) {
        const [gy, gm, gd] = jalaliToGregorian(p1, p2, p3);
        if (isValidYmd(gy, gm, gd)) {
          return {
            iso: `${gy}-${pad2(gm)}-${pad2(gd)}`,
            validity: 'valid',
            confidence: 'verified',
            verificationMethod: 'unambiguous_jalali_year_first',
          };
        }
      }
      return {
        iso: null,
        validity: 'invalid',
        confidence: 'invalid',
        verificationMethod: 'invalid_jalali_date',
      };
    }
    if (isValidYmd(p1, p2, p3)) {
      return {
        iso: `${p1}-${pad2(p2)}-${pad2(p3)}`,
        validity: 'valid',
        confidence: 'verified',
        verificationMethod: 'unambiguous_iso_year_first',
      };
    }
    return {
      iso: null,
      validity: 'invalid',
      confidence: 'invalid',
      verificationMethod: 'invalid_year_first_date',
    };
  }

  // 4-digit year at the end: DD/MM/YYYY or MM/DD/YYYY
  if (datePartMatch[3].length === 4) {
    const year = p3;
    if (year >= 1380 && year <= 1450) {
      const [gy, gm, gd] = jalaliToGregorian(year, p2, p1);
      if (isValidYmd(gy, gm, gd)) {
        return {
          iso: `${gy}-${pad2(gm)}-${pad2(gd)}`,
          validity: 'valid',
          confidence: 'verified',
          verificationMethod: 'unambiguous_jalali_year_end',
        };
      }
      return {
        iso: null,
        validity: 'invalid',
        confidence: 'invalid',
        verificationMethod: 'invalid_jalali_year_end',
      };
    }
    if (p1 > 12 && isValidYmd(year, p2, p1)) {
      return {
        iso: `${year}-${pad2(p2)}-${pad2(p1)}`,
        validity: 'valid',
        confidence: 'verified',
        verificationMethod: 'unambiguous_day_gt_12_DMY',
      };
    }
    if (p2 > 12 && isValidYmd(year, p1, p2)) {
      return {
        iso: `${year}-${pad2(p1)}-${pad2(p2)}`,
        validity: 'valid',
        confidence: 'verified',
        verificationMethod: 'unambiguous_day_gt_12_MDY',
      };
    }
    // Ambiguous p1 <= 12 && p2 <= 12: respect source-level format preference instead of silently defaulting all sheets to DMY
    if (options?.preferMonthFirst === true && isValidYmd(year, p1, p2)) {
      return {
        iso: `${year}-${pad2(p1)}-${pad2(p2)}`,
        validity: 'valid',
        confidence: 'inferred_source_format',
        verificationMethod: 'inferred_MDY_from_source_majority_and_adjacent_rows_pending_sheet_locale',
      };
    }
    if (options?.preferMonthFirst === false && isValidYmd(year, p2, p1)) {
      return {
        iso: `${year}-${pad2(p2)}-${pad2(p1)}`,
        validity: 'valid',
        confidence: 'inferred_source_format',
        verificationMethod: 'inferred_DMY_from_source_majority_pending_sheet_locale',
      };
    }
    if (isValidYmd(year, p2, p1)) {
      return {
        iso: `${year}-${pad2(p2)}-${pad2(p1)}`,
        validity: 'valid',
        confidence: 'ambiguous',
        verificationMethod: 'ambiguous_slash_date_default_DMY_unverified',
      };
    }
    if (isValidYmd(year, p1, p2)) {
      return {
        iso: `${year}-${pad2(p1)}-${pad2(p2)}`,
        validity: 'valid',
        confidence: 'ambiguous',
        verificationMethod: 'ambiguous_slash_date_default_MDY_unverified',
      };
    }
    return {
      iso: null,
      validity: 'invalid',
      confidence: 'invalid',
      verificationMethod: 'invalid_4digit_year_date',
    };
  }

  // 2-digit year: MM/DD/YY (Google Sheets US format: 10/31/26, 11/2/26) or DD/MM/YY
  const fullYear = p3 >= 0 && p3 <= 50 ? 2000 + p3 : 1900 + p3;
  if (p2 > 12 && isValidYmd(fullYear, p1, p2)) {
    return {
      iso: `${fullYear}-${pad2(p1)}-${pad2(p2)}`,
      validity: 'valid',
      confidence: 'verified',
      verificationMethod: 'unambiguous_day_gt_12_MDY_2digit_year',
    };
  }
  if (p1 > 12 && isValidYmd(fullYear, p2, p1)) {
    return {
      iso: `${fullYear}-${pad2(p2)}-${pad2(p1)}`,
      validity: 'valid',
      confidence: 'verified',
      verificationMethod: 'unambiguous_day_gt_12_DMY_2digit_year',
    };
  }
  if (options?.preferMonthFirst === false && isValidYmd(fullYear, p2, p1)) {
    return {
      iso: `${fullYear}-${pad2(p2)}-${pad2(p1)}`,
      validity: 'valid',
      confidence: 'inferred_source_format',
      verificationMethod: 'inferred_DMY_2digit_year',
    };
  }
  if (isValidYmd(fullYear, p1, p2)) {
    return {
      iso: `${fullYear}-${pad2(p1)}-${pad2(p2)}`,
      validity: 'valid',
      confidence: options?.preferMonthFirst === true ? 'inferred_source_format' : 'ambiguous',
      verificationMethod: 'inferred_MDY_2digit_year_step_date',
    };
  }
  if (isValidYmd(fullYear, p2, p1)) {
    return {
      iso: `${fullYear}-${pad2(p2)}-${pad2(p1)}`,
      validity: 'valid',
      confidence: 'ambiguous',
      verificationMethod: 'ambiguous_DMY_2digit_year',
    };
  }

  return {
    iso: null,
    validity: 'invalid',
    confidence: 'invalid',
    verificationMethod: 'unrecognized_2digit_year_date',
  };
}

export function scrubPii(rawText: string): string {
  if (!rawText) return '';
  let text = rawText.trim();
  // Redact email addresses
  text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[ایمیل-محافظت‌شده]');
  // Redact phone numbers (Iranian/International 9+ digits)
  text = text.replace(/(?:\+?\d[\d\s\-().]{7,}\d|[۰-۹]{9,14})/g, '[تلفن-محافظت‌شده]');
  // Redact LinkedIn profile slugs
  text = text.replace(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s,]+/gi, '[لینکدین-محافظت‌شده]');
  return text;
}

function stableHash128(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`.toUpperCase();
}

export function normalizeEmail(raw: string): string {
  const s = normalizeDigits(raw || '').trim().toLowerCase();
  if (!s || !s.includes('@') || s.includes('#error') || s.length < 5) return '';
  return s.replace(/\s+/g, '');
}

export function normalizePhone(raw: string): string {
  const digits = normalizeDigits(raw || '').replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15) return '';
  // Normalize Iranian mobile formats (+989xx / 00989xx / 09xx / 9xx -> 989xxxxxxxxx)
  if (digits.startsWith('0098') && digits.length >= 13) return digits.slice(2);
  if (digits.startsWith('98') && digits.length === 12) return digits;
  if (digits.startsWith('09') && digits.length === 11) return `98${digits.slice(1)}`;
  if (digits.startsWith('9') && digits.length === 10) return `98${digits}`;
  return digits;
}

export function createPersonIdentity(
  rawEmail: string,
  rawPhone: string,
  rawName: string,
  sourceId: SourceId,
  rowNumber: number
): {
  personKey: string;
  matchConfidence: CanonicalRecord['matchConfidence'];
} {
  const email = normalizeEmail(rawEmail);
  const phone = normalizePhone(rawPhone);
  const nameNorm = normalizeDigits(rawName || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  if (email) {
    return {
      personKey: `GE-${stableHash128(`email:${email}`).slice(0, 10)}`,
      matchConfidence: 'high_email_or_phone',
    };
  }
  if (phone) {
    return {
      personKey: `GE-${stableHash128(`phone:${phone}`).slice(0, 10)}`,
      matchConfidence: 'high_email_or_phone',
    };
  }
  if (nameNorm && nameNorm !== '-' && !/^#error/i.test(nameNorm)) {
    return {
      personKey: `GE-N-${stableHash128(`name:${nameNorm}`).slice(0, 8)}`,
      matchConfidence: 'low_name_only',
    };
  }
  return {
    personKey: `GE-ANON-${sourceId}-${rowNumber}`,
    matchConfidence: 'no_identifier',
  };
}

export const DEFAULT_SCHEMA_MAPPING: SchemaMappingConfig = {
  serviceMappings: {
    joboffer: 'job_offer_international',
    'job offer': 'job_offer_international',
    'جاب آفر': 'job_offer_international',
    'مهاجرت کاری': 'job_offer_international',
    'iran tecinical program': 'iran_technical_mentorship',
    'iran technical program': 'iran_technical_mentorship',
    'iran full program': 'iran_technical_mentorship',
    'استخدام در ایران': 'iran_technical_mentorship',
    bootcamps: 'bootcamp_private_or_semi',
    bootcamp: 'bootcamp_private_or_semi',
    'کارآموزی': 'bootcamp_private_or_semi',
    'بوت کمپ': 'bootcamp_private_or_semi',
    'work expreience': 'work_experience_verification',
    'work experience': 'work_experience_verification',
    'سابقه کار': 'work_experience_verification',
    'certificate': 'work_experience_verification',
    internatioanlizaton: 'business_internationalization',
    internationalization: 'business_internationalization',
    'بین‌المللی': 'business_internationalization',
    consulting: 'consulting_assessment',
    'مشاوره': 'consulting_assessment',
    'انتخاب مسیر شغلی': 'consulting_assessment',
  },
  statusMappings: {
    'paid and done': { stage: 'paid_or_active', payment: 'paid' },
    'در برنامه وارد شده است.(اقساطی)': { stage: 'paid_or_active', payment: 'partial_or_installment' },
    'payment email/contract': { stage: 'proposal_or_contract', payment: 'unpaid_or_not_converted' },
    'draft proposal': { stage: 'proposal_or_contract', payment: 'unpaid_or_not_converted' },
    'feedback on proposal': { stage: 'proposal_or_contract', payment: 'unpaid_or_not_converted' },
    'online session': { stage: 'session_or_interview', payment: 'unknown' },
    'next form': { stage: 'evaluation_pending', payment: 'unknown' },
    evaluation: { stage: 'evaluation_pending', payment: 'unknown' },
    'custom career path': { stage: 'proposal_or_contract', payment: 'unknown' },
    new: { stage: 'new_inquiry', payment: 'unknown' },
    'email 1': { stage: 'new_inquiry', payment: 'unknown' },
    'email sent': { stage: 'follow_up_or_postponed', payment: 'unknown' },
    'not answered email': { stage: 'follow_up_or_postponed', payment: 'unpaid_or_not_converted' },
    'not answered': { stage: 'follow_up_or_postponed', payment: 'unpaid_or_not_converted' },
    'need followup': { stage: 'follow_up_or_postponed', payment: 'unknown' },
    'follow up': { stage: 'follow_up_or_postponed', payment: 'unknown' },
    'follow up - recall': { stage: 'follow_up_or_postponed', payment: 'unknown' },
    recall: { stage: 'follow_up_or_postponed', payment: 'unknown' },
    pending: { stage: 'evaluation_pending', payment: 'unknown' },
    doing: { stage: 'session_or_interview', payment: 'unknown' },
    postpone: { stage: 'follow_up_or_postponed', payment: 'unknown' },
    unfinished: { stage: 'evaluation_pending', payment: 'unknown' },
    offboarding: { stage: 'canceled_or_closed', payment: 'unpaid_or_not_converted' },
    'not fit': { stage: 'not_fit_or_disqualified', payment: 'unpaid_or_not_converted' },
    canceled: { stage: 'canceled_or_closed', payment: 'canceled' },
    completed: { stage: 'follow_up_or_postponed', payment: 'unknown' },
  },
  periodBoundaries: {
    p1Label: 'دوره ۱: پایه تاریخی (۲۰۲۳–۲۰۲۴)',
    p1Start: '2023-01-01',
    p1End: '2024-12-31',
    p2Label: 'دوره ۲: گذار و فرم‌های ایران (۲۰۲۵–نیمه ۲۰۲۶)',
    p2Start: '2025-01-01',
    p2End: '2026-07-31',
    p3Label: 'دوره ۳: CRM یکپارچه و بازار جدید (اوت–نوامبر ۲۰۲۶)',
    p3Start: '2026-08-01',
    p3End: '2026-12-31',
  },
};

export function classifyPeriod(
  isoDate: string | null,
  sourceId: SourceId,
  boundaries: SchemaMappingConfig['periodBoundaries']
): { periodId: PeriodId; periodLabel: string } {
  if (isoDate) {
    if (isoDate >= boundaries.p3Start) {
      return { periodId: 'P3', periodLabel: boundaries.p3Label };
    }
    if (isoDate >= boundaries.p2Start) {
      return { periodId: 'P2', periodLabel: boundaries.p2Label };
    }
    return { periodId: 'P1', periodLabel: boundaries.p1Label };
  }
  // Never guess dates silently; mark period UNKNOWN when date is missing/invalid
  return { periodId: 'UNKNOWN', periodLabel: `تاریخ نامشخص (${sourceId})` };
}

export function mapService(
  rawService: string,
  sectionName: string,
  textHint: string,
  mapping: SchemaMappingConfig
): CanonicalService {
  const combined = `${rawService} ${sectionName} ${textHint}`.toLowerCase();

  for (const [key, value] of Object.entries(mapping.serviceMappings)) {
    if (rawService.toLowerCase().includes(key)) {
      return value;
    }
  }

  if (/joboffer|job offer|جاب آفر|مهاجرت کاری|کار در خارج|آلمان|اروپا|بین‌المللی/i.test(combined)) {
    if (/کسب.?و.?کار|business|استارتاپ|فروش محصول|internationaliz/i.test(combined)) {
      return 'business_internationalization';
    }
    return 'job_offer_international';
  }
  if (/work exp|certificate|سابقه کار|گواهی اشتغال|تایید سابقه/i.test(combined)) {
    return 'work_experience_verification';
  }
  if (/iran.*program|استخدام در ایران|بازار کار ایران|منتورینگ استخدام/i.test(combined)) {
    return 'iran_technical_mentorship';
  }
  if (/bootcamp|کارآموزی|بوت.?کمپ|دوره های کارآموزی/i.test(combined)) {
    return 'bootcamp_private_or_semi';
  }
  if (/internatioanl|internationaliz|هاب ارمنستان|توسعه کسب/i.test(combined)) {
    return 'business_internationalization';
  }
  if (/consult|مسیر شغلی|مشاوره|ارزیابی|انتخاب مسیر/i.test(combined)) {
    return 'consulting_assessment';
  }
  return 'other_or_unknown';
}

export function mapStatusAndPayment(
  rawStatus: string,
  flowStatus: string,
  internalText: string,
  paymentStr: string,
  prepayStr: string,
  datePayStr: string,
  mapping: SchemaMappingConfig
): { stage: CanonicalStage; payment: PaymentStatus; paymentNum: number | null } {
  const statusKey = rawStatus.trim().toLowerCase();
  const flowLower = flowStatus.trim().toLowerCase();
  const internalLower = internalText.toLowerCase();

  const paymentClean = normalizeDigits(paymentStr || '').replace(/[^\d.]/g, '');
  const prepayClean = normalizeDigits(prepayStr || '').replace(/[^\d.]/g, '');
  const payNum = paymentClean ? Number(paymentClean) : null;
  const prepayNum = prepayClean ? Number(prepayClean) : null;

  // Explicit financial proof overrides generic status
  if ((payNum !== null && payNum > 0) || (datePayStr && datePayStr.trim() !== '')) {
    return { stage: 'paid_or_active', payment: 'paid', paymentNum: payNum };
  }
  if (prepayNum !== null && prepayNum > 0) {
    return { stage: 'paid_or_active', payment: 'partial_or_installment', paymentNum: prepayNum };
  }
  if (/اقساطی|در برنامه وارد شده/i.test(internalLower)) {
    return { stage: 'paid_or_active', payment: 'partial_or_installment', paymentNum: null };
  }

  if (statusKey && mapping.statusMappings[statusKey]) {
    const mapped = mapping.statusMappings[statusKey];
    return { stage: mapped.stage, payment: mapped.payment, paymentNum: null };
  }

  if (/paid and done|پرداخت انجام/i.test(statusKey + ' ' + internalLower)) {
    return { stage: 'paid_or_active', payment: 'paid', paymentNum: null };
  }
  if (/canceled|کنسل|بسته شدن پرونده/i.test(statusKey + ' ' + internalLower)) {
    return { stage: 'canceled_or_closed', payment: 'canceled', paymentNum: null };
  }
  if (/trash|بلاک لیست|not fit|نامتناسب/i.test(flowLower + ' ' + statusKey)) {
    return { stage: 'not_fit_or_disqualified', payment: 'unpaid_or_not_converted', paymentNum: null };
  }

  return { stage: 'unknown', payment: 'unknown', paymentNum: null };
}

const NEED_RULES: Array<{ tag: string; regex: RegExp }> = [
  { tag: 'دریافت جاب‌آفر و مهاجرت کاری بین‌المللی', regex: /جاب.?آفر|job\s*offer|مهاجرت کاری|ویزای کار|اسپانسر|آلمان|اروپا|کانادا|خارج از کشور/i },
  { tag: 'یافتن شغل و استخدام تخصصی در ایران', regex: /استخدام در ایران|بازار کار ایران|پیدا کردن کار|شغل بهتر|مصاحبه فنی|کیس.?استادی/i },
  { tag: 'اصلاح رزومه، لینکدین و پورتفولیو', regex: /رزومه|لینکدین|پورتفولیو|نمونه کار|ats|پروفایل/i },
  { tag: 'کارآموزی، پروژه واقعی و تجربه عملی', regex: /کارآموزی|internship|پروژه واقعی|تجربه عملی|بدون سابقه|بوت.?کمپ/i },
  { tag: 'انتخاب مسیر شغلی و کوچینگ تخصصی', regex: /مسیر شغلی|انتخاب مسیر|سردرگم|تغییر مسیر|career\s*path|کوچینگ|مشاوره/i },
  { tag: 'تایید سابقه کار و مدارک شغلی', regex: /سابقه کار|تایید سابقه|گواهی اشتغال|work\s*exp|certificate/i },
  { tag: 'تقویت زبان انگلیسی و مصاحبه بین‌المللی', regex: /زبان انگلیسی|آیلتس|مکالمه|english|مصاحبه انگلیسی/i },
  { tag: 'مهارت‌های AI، دیتا، محصول و فنی', regex: /هوش مصنوعی|ai|دیتا|data|پایتون|فرانت|بک.?اند|ui|ux|محصول|product|مارکتینگ/i },
  { tag: 'بین‌المللی‌سازی کسب‌وکار و فریلنسری ارزی', regex: /کسب.?و.?کار|ارمنستان|دلاری|فریلنس|فروش بین.?المللی|b2b|مارکت اینترنشنال/i },
];

const OBJECTION_RULES: Array<{ tag: string; regex: RegExp }> = [
  { tag: 'حساسیت قیمتی / مشکل مالی و توان پرداخت', regex: /مبلغ بالا|مشکل مالی|گران|هزینه|تخفیف|قسط|اقساط|بودجه|پول ندار|بضاعت/i },
  { tag: 'عدم پاسخگویی و رها کردن فرایند (Drop-off)', regex: /عدم پاسخ|پاسخ نداد|ریجکت|شرکت نکرد|مهلت|بسته شدن پرونده|تکرار/i },
  { tag: 'عدم تطابق سطح و نیاز (Not Fit / صرفاً کارآموزی رایگان)', regex: /نامتناسب|not\s*fit|کارآموزی|بلاک لیست|صرفا کارآموزی|بدون هزینه/i },
  { tag: 'کمبود زمان یا تأخیر ورود به برنامه', regex: /تعویق|وقت|زمان آزاد|مهلت خواسته|سربازی|دانشگاه/i },
  { tag: 'نگرانی بابت ریسک نتیجه، ویزا یا اعتماد', regex: /تضمین|اعتماد|ریسک|ویزا|آینده|نامطمئن|تردید/i },
];

export function extractTags(text: string): { needs: string[]; objections: string[] } {
  const needs: string[] = [];
  const objections: string[] = [];
  for (const r of NEED_RULES) {
    if (r.regex.test(text)) needs.push(r.tag);
  }
  for (const r of OBJECTION_RULES) {
    if (r.regex.test(text)) objections.push(r.tag);
  }
  return { needs, objections };
}

export function assignPersona(rec: {
  canonicalService: CanonicalService;
  experienceLevel: string;
  ageGroup: string;
  detectedNeeds: string[];
  customerText: string;
  rawService: string;
}): string {
  const combined = `${rec.experienceLevel} ${rec.customerText} ${rec.rawService}`.toLowerCase();

  if (
    rec.canonicalService === 'business_internationalization' ||
    /کسب.?و.?کار|فروش|b2b|ارمنستان|فریلنس|مدیر مارکتینگ|استارتاپ/i.test(combined)
  ) {
    return 'PERSONA_B2B_FOUNDER_FREELANCER';
  }
  if (
    rec.canonicalService === 'job_offer_international' ||
    /جاب.?آفر|مهاجرت کاری|ویزای کار|اسپانسر|کار در خارج/i.test(combined)
  ) {
    if (/بدون سابقه|زیر ۱ سال|دانشجو|مبتدی|کارآموز/i.test(combined)) {
      return 'PERSONA_JUNIOR_ASPIRANT';
    }
    return 'PERSONA_EXP_INT_SEEKER';
  }
  if (
    rec.canonicalService === 'work_experience_verification' ||
    /سابقه کار|گواهی|تایید سابقه/i.test(combined)
  ) {
    return 'PERSONA_WORK_CERT_NEEDER';
  }
  if (
    /دانشجو|کارآموزی|مبتدی|تازه.?کار|بدون سابقه|۰ تا ۱|زیر ۱ سال|سربازی/i.test(combined) ||
    rec.canonicalService === 'bootcamp_private_or_semi'
  ) {
    return 'PERSONA_STUDENT_OR_JUNIOR';
  }
  if (
    rec.canonicalService === 'iran_technical_mentorship' ||
    /استخدام در ایران|بازار کار ایران|۳ تا ۵|بیش از ۵|ارشد|سنیور/i.test(combined)
  ) {
    return 'PERSONA_DOMESTIC_CAREER_SWITCHER';
  }
  if (
    rec.canonicalService === 'consulting_assessment' ||
    /مشاوره|انتخاب مسیر|طراحی مسیر|مسیر شغلی|سردرگم|تغییر مسیر|career\s*path|consulting|guidance|راهنمایی/i.test(
      combined
    )
  ) {
    return 'PERSONA_CAREER_EXPLORER';
  }
  return 'PERSONA_UNCLASSIFIED';
}

const PII_HEADER_REGEX = /^(نام|نام و نام خانوادگی|name|full name|ایمیل|email|email address|تلفن|phone|شماره تماس.*|لینک لینکدین|لینک پلتفرم کاری)$/i;

export interface RawSheetInput {
  sourceId: SourceId;
  sourceLabel: string;
  spreadsheetName: string;
  sourceUrl: string;
  tabName: string;
  sheetId: string;
  dataOrigin: SourceInventoryItem['dataOrigin'];
  retrievedAt: string;
  rows: string[][];
  cellNotes?: Array<{ rowNumber: number; colIndex: number; note: string }>;
  comments?: SheetCommentItem[];
  commentsAccessError?: string;
}

export function normalizeAllSources(
  inputs: RawSheetInput[],
  mapping: SchemaMappingConfig = DEFAULT_SCHEMA_MAPPING
): {
  records: CanonicalRecord[];
  inventory: SourceInventoryItem[];
  validation: DataValidationSummary;
  unlinkedComments: SheetCommentItem[];
} {
  const records: CanonicalRecord[] = [];
  const inventory: SourceInventoryItem[] = [];
  const allComments: SheetCommentItem[] = [];
  const warnings: string[] = [];

  for (const src of inputs) {
    const rows = src.rows;
    const notesByRow = new Map<number, string[]>();
    for (const n of src.cellNotes ?? []) {
      const list = notesByRow.get(n.rowNumber) ?? [];
      list.push(n.note);
      notesByRow.set(n.rowNumber, list);
    }

    const commentsByRow = new Map<number, SheetCommentItem[]>();
    for (const c of src.comments ?? []) {
      allComments.push(c);
      if (c.rowNumber !== null && c.tabName === src.tabName) {
        const list = commentsByRow.get(c.rowNumber) ?? [];
        list.push(c);
        commentsByRow.set(c.rowNumber, list);
      }
    }

    // Detect if this sheet is a multi-section Master CRM sheet (has col 34..45 CRM workflow headers or multiple subheaders below row 0)
    const topHeaders = (rows[0] ?? []).map((h) => h.trim());
    const looksLikeMasterCrm =
      topHeaders[34] === 'Service' ||
      topHeaders[35] === 'User Status' ||
      rows.slice(1, 30).some((r) => isMasterHeaderRow(r));

    if (looksLikeMasterCrm) {
      const { sections } = splitMasterCrmSections(rows);
      let minDate = '';
      let maxDate = '';
      let sectionRowsCount = 0;

      for (const sec of sections) {
        for (const r of sec.rows) {
          sectionRowsCount++;
          const cells = r.cells;
          const headers = sec.headers;

          // Extract fields using dynamic section headers
          let name = '';
          let email = '';
          let phone = '';
          let rawDate = '';
          let score = '';
          let ageGroup = '';
          let experienceLevel = '';
          let specialtyDomain = '';
          let languageLevel = '';
          const customerStatements: Array<{ field: string; text: string }> = [];

          // Detect shifted row in Master_CRM (e.g. Timestamp in col 0, optional Score in col 1, Email/Name/Phone shifted)
          const firstHeaderLower = (headers[0] ?? '').trim().toLowerCase();
          const secondHeaderLower = (headers[1] ?? '').trim().toLowerCase();
          const col0Val = (cells[0] ?? '').trim();
          const col1Val = (cells[1] ?? '').trim();
          const col2Val = (cells[2] ?? '').trim();
          const isShiftedTimestampRow =
            (firstHeaderLower === 'نام' || firstHeaderLower === 'name' || firstHeaderLower === 'timestamp') &&
            /^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(col0Val);
          const col0IsEmail = Boolean(normalizeEmail(col0Val));

          let headerOffset = 0;
          if (col0IsEmail) {
            // Email-first shifted form rows (e.g. rows 15, 18, 29, 38, 223, 224)
            email = col0Val;
          } else if (isShiftedTimestampRow) {
            rawDate = col0Val;
            if (normalizeEmail(col1Val)) {
              email = col1Val;
              // Score column omitted when header expects Score at col 1
              if (secondHeaderLower.includes('امتیاز') || secondHeaderLower === 'score') {
                headerOffset = -1;
              }
            } else if (/^\d+\s*\/\s*\d+$/.test(col1Val) || normalizeEmail(col2Val)) {
              score = col1Val;
              if (normalizeEmail(col2Val)) email = col2Val;
              if (firstHeaderLower === 'نام' || firstHeaderLower === 'name') {
                name = (cells[3] ?? '').trim();
                phone = (cells[4] ?? '').trim();
                headerOffset = 2;
              } else {
                name = (cells[3] ?? '').trim();
                phone = (cells[4] ?? '').trim();
                headerOffset = 0;
              }
            } else {
              name = col1Val;
              if (normalizeEmail(col2Val)) email = col2Val;
              phone = (cells[3] ?? '').trim();
              headerOffset = 1;
            }
          }

          for (let col = 0; col < 34; col++) {
            if (col0IsEmail && col === 0) continue;
            if (isShiftedTimestampRow && headerOffset > 0 && col <= headerOffset + 2) continue;
            if (isShiftedTimestampRow && (col === 0 || (col === 1 && normalizeEmail(col1Val)))) continue;

            const hdrIdx = Math.max(0, col - headerOffset);
            const h = (headers[hdrIdx] ?? '').trim();
            const val = (cells[col] ?? '').trim();
            if (!val) continue;

            // Universal email rescue: never allow an email string into name, score, or customerStatements
            if (normalizeEmail(val)) {
              if (!email) email = val;
              continue;
            }

            // Detect standalone shifted timestamp in col 0
            if (col === 0 && /^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(val)) {
              if (!rawDate) rawDate = val;
              continue;
            }

            // Phone rescue on early identity columns
            if (
              col <= 4 &&
              !phone &&
              /^(?:\+?\d[\d\s\-().]{6,}\d|[۰-۹]{9,14})$/.test(val) &&
              !/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(val)
            ) {
              phone = val;
              continue;
            }

            const hl = h.toLowerCase();
            if (hl === 'نام' || hl === 'نام و نام خانوادگی' || hl === 'name' || hl === 'full name') {
              // Guard against long proposal-feedback sentences sitting under shifted Name header
              if (val.length <= 45 && !/[،.؟\n]/.test(val)) {
                name = val;
              } else {
                customerStatements.push({ field: 'توضیحات / بازخورد مشتری', text: scrubPii(val) });
              }
            } else if (hl.includes('ایمیل') || hl.includes('email')) {
              if (normalizeEmail(val)) {
                email = val;
              } else if (col > 1 && val !== '-' && val !== 'Link') {
                // Shifted non-email attribute under mismatched header: preserve text without overwriting email
                customerStatements.push({ field: 'سایر / مشخصات', text: scrubPii(val) });
              }
            } else if (hl.includes('تلفن') || hl.includes('phone') || hl.includes('شماره تماس')) {
              if (/^(?:\+?\d[\d\s\-().]{6,}\d|[۰-۹]{9,14})$/.test(val)) {
                phone = val;
              } else if (col > 2 && val !== '-' && val !== 'Link') {
                customerStatements.push({ field: 'سایر / مشخصات', text: scrubPii(val) });
              }
            } else if (hl === 'timestamp' || hl === 'تاریخ' || hl === 'date') {
              if (!rawDate) rawDate = val;
            } else if (hl.includes('امتیاز') || hl === 'score') {
              if (/^\d+(?:\s*\/\s*\d+)?$/.test(val)) {
                score = val;
              }
            } else if (hl.includes('گروه سنی')) {
              ageGroup = val;
            } else if (hl.includes('سابقه کاری') || hl.includes('وضعیت فعلی') || hl.includes('وضعیت کاری')) {
              if (!experienceLevel) experienceLevel = val;
              customerStatements.push({ field: h || `ستون ${col + 1}`, text: scrubPii(val) });
            } else if (hl.includes('حوزه تخصصی') || hl.includes('حوزه اصلی')) {
              specialtyDomain = val;
              customerStatements.push({ field: h || `ستون ${col + 1}`, text: scrubPii(val) });
            } else if (hl.includes('سطح زبان')) {
              languageLevel = val;
              customerStatements.push({ field: h || `ستون ${col + 1}`, text: scrubPii(val) });
            } else if (!PII_HEADER_REGEX.test(h) && val !== 'Link' && val !== '-') {
              customerStatements.push({ field: h || `ستون ${col + 1}`, text: scrubPii(val) });
            }
          }

          // Fallback date from col 39 (Current Step Date) if form date is absent or shifted to non-date attribute
          // Note: CRM_1_NEW col 0 timestamps use DD/MM/YYYY (115 unambiguous DMY vs 0 MDY), while col 39 uses MM/DD/YY
          const stepDateRaw = (cells[39] ?? '').trim();
          const formDateParsed = rawDate
            ? parseFlexibleDate(rawDate, { preferMonthFirst: false })
            : { iso: null, validity: 'missing' as const, confidence: 'missing' as const, verificationMethod: 'empty_or_error_cell' };
          const stepDateParsed = stepDateRaw
            ? parseFlexibleDate(stepDateRaw, { preferMonthFirst: true })
            : { iso: null, validity: 'missing' as const, confidence: 'missing' as const, verificationMethod: 'empty_or_error_cell' };
          let chosenDateRaw = rawDate || stepDateRaw;
          let parsedDate = formDateParsed;
          if (formDateParsed.validity !== 'valid') {
            if (rawDate && formDateParsed.validity === 'invalid') {
              customerStatements.push({ field: 'سایر / سطح', text: scrubPii(rawDate) });
            }
            if (stepDateParsed.validity === 'valid') {
              chosenDateRaw = stepDateRaw;
              parsedDate = stepDateParsed;
            } else if (!rawDate) {
              chosenDateRaw = stepDateRaw;
              parsedDate = stepDateParsed;
            }
          }
          if (parsedDate.iso) {
            if (!minDate || parsedDate.iso < minDate) minDate = parsedDate.iso;
            if (!maxDate || parsedDate.iso > maxDate) maxDate = parsedDate.iso;
          }

          const rawService = (cells[34] ?? '').trim();
          const rawStatus = (cells[35] ?? '').trim();
          const flowStatus = (cells[36] ?? '').trim();
          const detailNote = (cells[37] ?? '').trim();
          const currentStep = (cells[38] ?? '').trim();
          const algoScore = (cells[40] ?? '').trim();
          const proposalTitle = (cells[41] ?? '').trim();
          const followUpAction = (cells[43] ?? '').trim();
          const followUpDetail = (cells[45] ?? '').trim();

          const internalNotes: Array<{ field: string; text: string }> = [];
          if (detailNote && detailNote !== 'یادداشت های مشاور روی فرم های قبلی') {
            internalNotes.push({ field: 'Detail (یادداشت مشاور)', text: scrubPii(detailNote) });
          }
          if (currentStep && currentStep !== 'Link') {
            internalNotes.push({ field: 'Current Step', text: scrubPii(currentStep) });
          }
          if (followUpAction) {
            internalNotes.push({ field: 'Follow-Up Action', text: scrubPii(followUpAction) });
          }
          if (followUpDetail) {
            internalNotes.push({ field: 'Follow-Up Detail', text: scrubPii(followUpDetail) });
          }
          if (proposalTitle && proposalTitle !== 'Link' && proposalTitle !== '-') {
            internalNotes.push({ field: 'Proposal', text: scrubPii(proposalTitle) });
          }
          for (const note of notesByRow.get(r.rowNumber) ?? []) {
            internalNotes.push({ field: 'یادداشت سلول (Cell Note)', text: scrubPii(note) });
          }

          const rowComments = commentsByRow.get(r.rowNumber) ?? [];
          for (const c of rowComments) {
            c.linkedRecordId = `${src.sourceId}:${r.rowNumber}`;
            c.isLinked = true;
          }

          const customerTextAll = customerStatements.map((s) => s.text).join(' | ');
          const internalTextAll = [
            ...internalNotes.map((n) => n.text),
            ...rowComments.map((c) => c.content),
          ].join(' | ');

          const canonicalService = mapService(rawService, sec.sectionName, customerTextAll, mapping);
          const { stage, payment, paymentNum } = mapStatusAndPayment(
            rawStatus,
            flowStatus,
            internalTextAll,
            '',
            '',
            '',
            mapping
          );
          const { needs, objections } = extractTags(`${customerTextAll} ${rawService} ${internalTextAll}`);
          const period = classifyPeriod(parsedDate.iso, src.sourceId, mapping.periodBoundaries);
          const identity = createPersonIdentity(email, phone, name, src.sourceId, r.rowNumber);
          const personaId = assignPersona({
            canonicalService,
            experienceLevel,
            ageGroup,
            detectedNeeds: needs,
            customerText: customerTextAll,
            rawService,
          });

          records.push({
            recordId: `${src.sourceId}:${r.rowNumber}`,
            personKey: identity.personKey,
            sourceId: src.sourceId,
            sourceLabel: src.sourceLabel,
            spreadsheetName: src.spreadsheetName,
            tabName: src.tabName,
            sectionName: sec.sectionName,
            rowNumber: r.rowNumber,
            rawDate: chosenDateRaw,
            normalizedDate: parsedDate.iso,
            dateValidity: parsedDate.validity,
            dateConfidence: parsedDate.confidence,
            dateVerificationMethod: parsedDate.verificationMethod,
            periodId: period.periodId,
            periodLabel: period.periodLabel,
            acquisitionChannel: sec.sectionName,
            rawService: rawService || sec.sectionName,
            canonicalService,
            rawStatus: rawStatus || 'نامشخص',
            flowStatus,
            canonicalStage: stage,
            paymentStatus: payment,
            paymentAmountNumeric: paymentNum,
            priceAmountNumeric: null,
            currency: 'Unknown',
            advisor: '',
            score: score || algoScore,
            ageGroup,
            experienceLevel,
            specialtyDomain,
            languageLevel,
            customerStatements,
            internalNotes,
            linkedComments: rowComments,
            detectedNeeds: needs,
            detectedObjections: objections,
            personaId,
            duplicateGroupSize: 1,
            matchConfidence: identity.matchConfidence,
          });
        }
      }

      inventory.push({
        sourceId: src.sourceId,
        sourceUrl: src.sourceUrl,
        spreadsheetName: src.spreadsheetName,
        tabName: src.tabName,
        sheetId: src.sheetId,
        approxRows: sectionRowsCount,
        columns: topHeaders.filter(Boolean),
        dateCoverage: minDate && maxDate ? `${minDate} تا ${maxDate}` : 'تاریخ محدود / ناقص',
        schemaNotes: `شامل ${sections.length} بخش/فرم تودرتو (${sections.map((s) => s.sectionName).slice(0, 4).join('، ')}...)`,
        accessStatus: src.commentsAccessError
          ? 'partial_no_comments'
          : src.dataOrigin === 'live_google_sheets'
          ? 'live_oauth_synced'
          : 'snapshot_loaded',
        dataOrigin: src.dataOrigin,
        retrievedAt: src.retrievedAt,
        commentsCount: (src.comments ?? []).length,
        notesCount: (src.cellNotes ?? []).length,
        errorMessage: src.commentsAccessError,
      });
    } else {
      // Standard tabular CRM (CRM 2: GoalEarn_User_Data or CRM 3: User-flow or generic sheet)
      const headers = topHeaders;
      let minDate = '';
      let maxDate = '';
      let validRowsCount = 0;

      const idxOf = (patterns: RegExp[]) =>
        headers.findIndex((h) => patterns.some((p) => p.test(h)));

      const emailIdx = idxOf([/^email$/i, /^email address$/i, /^ایمیل$/i]);
      const altEmailIdx = headers.findIndex((h, i) => i !== emailIdx && /ایمیل|email/i.test(h));
      const nameIdx = idxOf([/^name$/i, /نام و نام خانوادگی/i, /^نام$/i]);
      const phoneIdx = idxOf([/^phone$/i, /شماره تماس/i, /تلفن/i]);
      const dateIdx = idxOf([/^timestamp$/i, /^date$/i, /^تاریخ$/i]);
      const lastChangeIdx = idxOf([/last status change/i, /date-evaluation/i]);
      const statusIdx = idxOf([/^status$/i, /وضعیت/i]);
      const advisorIdx = idxOf([/^advisor$/i]);
      const programIdx = idxOf([/^program$/i, /^subject$/i, /در چه زمینه ای/i]);
      const finalProgramIdx = idxOf([/^final program$/i, /^program-final$/i, /^career-path-final$/i]);
      const channelIdx = idxOf([/^channel$/i, /^source$/i]);
      const scoreIdx = idxOf([/^score$/i]);
      const totalPayIdx = idxOf([/^total payment$/i]);
      const totalPriceIdx = idxOf([/^total price$/i]);
      const prepayIdx = idxOf([/^prepay$/i]);
      const datePayIdx = idxOf([/^date-pay$/i]);

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row.some((c) => c.trim() !== '')) continue;
        validRowsCount++;
        const rowNumber = i + 1;

        const email =
          (emailIdx >= 0 ? row[emailIdx] : '') || (altEmailIdx >= 0 ? row[altEmailIdx] : '');
        const name = nameIdx >= 0 ? row[nameIdx] ?? '' : '';
        const phone = phoneIdx >= 0 ? row[phoneIdx] ?? '' : '';
        const rawDate =
          (dateIdx >= 0 ? row[dateIdx] ?? '' : '') ||
          (lastChangeIdx >= 0 ? row[lastChangeIdx] ?? '' : '');

        // CRM_2_MID and CRM_3_OLD export Gregorian slash dates in MM/DD/YYYY order (251 unambiguous MDY vs 0 DMY in CRM_2_MID)
        const parsedDate = parseFlexibleDate(rawDate, { preferMonthFirst: true });
        if (parsedDate.iso) {
          if (!minDate || parsedDate.iso < minDate) minDate = parsedDate.iso;
          if (!maxDate || parsedDate.iso > maxDate) maxDate = parsedDate.iso;
        }

        const rawStatus = statusIdx >= 0 ? (row[statusIdx] ?? '').trim() : '';
        const rawService =
          (programIdx >= 0 ? (row[programIdx] ?? '').trim() : '') ||
          (finalProgramIdx >= 0 ? (row[finalProgramIdx] ?? '').trim() : '');
        const advisor = advisorIdx >= 0 ? (row[advisorIdx] ?? '').trim() : '';
        const channel = channelIdx >= 0 ? (row[channelIdx] ?? '').trim() : '';
        const score = scoreIdx >= 0 ? (row[scoreIdx] ?? '').trim() : '';
        const totalPay = totalPayIdx >= 0 ? (row[totalPayIdx] ?? '').trim() : '';
        const totalPrice = totalPriceIdx >= 0 ? (row[totalPriceIdx] ?? '').trim() : '';
        const prepay = prepayIdx >= 0 ? (row[prepayIdx] ?? '').trim() : '';
        const datePay = datePayIdx >= 0 ? (row[datePayIdx] ?? '').trim() : '';

        const customerStatements: Array<{ field: string; text: string }> = [];
        const internalNotes: Array<{ field: string; text: string }> = [];

        headers.forEach((h, col) => {
          const val = (row[col] ?? '').trim();
          if (!val || val === '-') return;
          if (col === emailIdx || col === altEmailIdx || col === nameIdx || col === phoneIdx) return;

          if (
            /user detail|after call|problem|advisor|final program|program model|next action/i.test(h)
          ) {
            internalNotes.push({ field: h, text: scrubPii(val) });
          } else if (
            /در چه زمینه|توضیحات|subject|description|questions|purpose|career-path|how/i.test(h)
          ) {
            customerStatements.push({ field: h, text: scrubPii(val) });
          }
        });

        for (const note of notesByRow.get(rowNumber) ?? []) {
          internalNotes.push({ field: 'یادداشت سلول (Cell Note)', text: scrubPii(note) });
        }

        const rowComments = commentsByRow.get(rowNumber) ?? [];
        for (const c of rowComments) {
          c.linkedRecordId = `${src.sourceId}:${rowNumber}`;
          c.isLinked = true;
        }

        const customerTextAll = customerStatements.map((s) => s.text).join(' | ');
        const internalTextAll = [
          ...internalNotes.map((n) => n.text),
          ...rowComments.map((c) => c.content),
        ].join(' | ');

        const canonicalService = mapService(rawService, src.tabName, customerTextAll, mapping);
        const { stage, payment, paymentNum } = mapStatusAndPayment(
          rawStatus,
          '',
          internalTextAll,
          totalPay,
          prepay,
          datePay,
          mapping
        );
        const { needs, objections } = extractTags(`${rawService} ${customerTextAll} ${internalTextAll}`);
        const period = classifyPeriod(parsedDate.iso, src.sourceId, mapping.periodBoundaries);
        const identity = createPersonIdentity(email, phone, name, src.sourceId, rowNumber);
        const personaId = assignPersona({
          canonicalService,
          experienceLevel: '',
          ageGroup: '',
          detectedNeeds: needs,
          customerText: customerTextAll,
          rawService,
        });

        const priceClean = normalizeDigits(totalPrice).replace(/[^\d.]/g, '');
        const priceNum = priceClean ? Number(priceClean) : null;

        records.push({
          recordId: `${src.sourceId}:${rowNumber}`,
          personKey: identity.personKey,
          sourceId: src.sourceId,
          sourceLabel: src.sourceLabel,
          spreadsheetName: src.spreadsheetName,
          tabName: src.tabName,
          sectionName: src.tabName,
          rowNumber,
          rawDate,
          normalizedDate: parsedDate.iso,
          dateValidity: parsedDate.validity,
          dateConfidence: parsedDate.confidence,
          dateVerificationMethod: parsedDate.verificationMethod,
          periodId: period.periodId,
          periodLabel: period.periodLabel,
          acquisitionChannel: channel || 'نامشخص',
          rawService: rawService || 'نامشخص',
          canonicalService,
          rawStatus: rawStatus || 'نامشخص',
          flowStatus: '',
          canonicalStage: stage,
          paymentStatus: payment,
          paymentAmountNumeric: paymentNum,
          priceAmountNumeric: priceNum,
          currency: paymentNum || priceNum ? 'Toman' : 'Unknown',
          advisor,
          score,
          ageGroup: '',
          experienceLevel: '',
          specialtyDomain: '',
          languageLevel: '',
          customerStatements,
          internalNotes,
          linkedComments: rowComments,
          detectedNeeds: needs,
          detectedObjections: objections,
          personaId,
          duplicateGroupSize: 1,
          matchConfidence: identity.matchConfidence,
        });
      }

      inventory.push({
        sourceId: src.sourceId,
        sourceUrl: src.sourceUrl,
        spreadsheetName: src.spreadsheetName,
        tabName: src.tabName,
        sheetId: src.sheetId,
        approxRows: validRowsCount,
        columns: headers.filter(Boolean),
        dateCoverage: minDate && maxDate ? `${minDate} تا ${maxDate}` : 'تاریخ محدود / ناقص',
        schemaNotes:
          src.sourceId === 'CRM_2_MID'
            ? 'فرم راهنمایی و مشاوره وب‌سایت ایران (فاقد ستون مبلغ پرداخت عددی)'
            : src.sourceId === 'CRM_3_OLD'
            ? 'قیف تاریخی ۲۰۲۳–۲۰۲۴ با ستون‌های Total payment/Prepay (اغلب خالی)'
            : 'جدول استاندارد CRM',
        accessStatus: src.commentsAccessError
          ? 'partial_no_comments'
          : src.dataOrigin === 'live_google_sheets'
          ? 'live_oauth_synced'
          : 'snapshot_loaded',
        dataOrigin: src.dataOrigin,
        retrievedAt: src.retrievedAt,
        commentsCount: (src.comments ?? []).length,
        notesCount: (src.cellNotes ?? []).length,
        errorMessage: src.commentsAccessError,
      });
    }
  }

  // Deduplication counts across all normalized records
  const personCounts = new Map<string, number>();
  for (const r of records) {
    personCounts.set(r.personKey, (personCounts.get(r.personKey) ?? 0) + 1);
  }
  for (const r of records) {
    const count = personCounts.get(r.personKey) ?? 1;
    r.duplicateGroupSize = count;
    if (count === 1 && r.matchConfidence === 'high_email_or_phone') {
      r.matchConfidence = 'unique';
    }
  }

  const uniquePeople = personCounts.size;
  const duplicateRawRows = records.length - uniquePeople;
  const validDatedRows = records.filter((r) => r.dateValidity === 'valid').length;
  const missingDateRows = records.filter((r) => r.dateValidity === 'missing').length;
  const invalidDateRows = records.filter((r) => r.dateValidity === 'invalid').length;
  const inferredFormatDates = records.filter((r) => r.dateConfidence === 'inferred_source_format').length;
  const ambiguousDates = records.filter((r) => r.dateConfidence === 'ambiguous').length;
  const missingIdentifierRows = records.filter((r) => r.matchConfidence === 'no_identifier').length;
  const missingStatusRows = records.filter((r) => r.rawStatus === 'نامشخص').length;
  const blankPaymentRows = records.filter(
    (r) => r.paymentStatus === 'unknown' && r.paymentAmountNumeric === null
  ).length;
  const lowConfidenceMatches = records.filter((r) => r.matchConfidence === 'low_name_only').length;
  const unlinkedComments = allComments.filter((c) => !c.isLinked);

  if (inferredFormatDates > 0) {
    warnings.push(
      `${inferredFormatDates} تاریخ مبهم (روز و ماه هر دو ≤ ۱۲) بر اساس الگوی غالب شیت مبدأ (MM/DD در CRM2/CRM3 و DD/MM در CRM1) تفسیر شده‌اند و برای قطعیت ۱۰۰٪ نیازمند بررسی Locale در Google Sheets API هستند.`
    );
  }
  if (missingDateRows > 0) {
    warnings.push(`${missingDateRows} ردیف فاقد تاریخ معتبر هستند و در دوره "تاریخ نامشخص" نگهداری شده‌اند.`);
  }
  if (blankPaymentRows > 0) {
    warnings.push(
      `در ${blankPaymentRows} ردیف فیلد پرداخت خالی یا غیرعددی است (به عنوان "نامشخص" ثبت شده و صفر فرض نشده است).`
    );
  }
  const snapshotSources = inventory.filter((i) => i.dataOrigin === 'snapshot').length;
  if (snapshotSources > 0) {
    warnings.push(
      `${snapshotSources} منبع از اسنپ‌شات CSV بارگذاری شده و فاقد رشته‌کامنت‌های لحظه‌ای Google Sheets است؛ برای دریافت کامنت‌ها با حساب گوگل متصل شوید.`
    );
  }
  const partialCommentTabs = inventory.filter((i) => i.accessStatus === 'partial_no_comments');
  if (partialCommentTabs.length > 0) {
    warnings.push(
      `دسترسی به کامنت‌های Google Drive در ${partialCommentTabs.length} تب محدود یا مسدود بود؛ مقادیر سلول‌ها بدون کامنت‌ها بارگذاری شدند (${partialCommentTabs[0].errorMessage || 'خطای دسترسی Drive Comments'}).`
    );
  }

  return {
    records,
    inventory,
    validation: {
      totalRawRows: records.length,
      validDatedRows,
      missingDateRows,
      invalidDateRows,
      inferredFormatDates,
      ambiguousDates,
      missingIdentifierRows,
      missingStatusRows,
      blankPaymentRows,
      duplicateRawRows,
      uniquePeople,
      lowConfidenceMatches,
      unlinkedCommentsCount: unlinkedComments.length,
      warnings,
    },
    unlinkedComments,
  };
}

export function parseCsvSource(
  csvText: string,
  meta: Omit<RawSheetInput, 'rows'>
): RawSheetInput {
  return {
    ...meta,
    rows: parseCsv(csvText),
  };
}
