import * as XLSX from 'xlsx';
import { isMasterHeaderRow, splitMasterCrmSections } from './csvParser.ts';
import { mapService, mapStatusAndPayment, DEFAULT_SCHEMA_MAPPING, normalizeDigits, normalizeEmail, normalizePhone } from './normalizer.ts';
import type { RawSheetInput } from './normalizer.ts';
import { SERVICE_LABELS_FA, STAGE_LABELS_FA } from './metricsEngine.ts';
import type { CanonicalService, CanonicalStage, SourceId } from './types.ts';

export interface MarketingLeadRow {
  email: string;
  phone: string;
  name: string;
  sources: SourceId[];
  canonicalServices: CanonicalService[];
  latestStage: CanonicalStage;
  rawStatuses: string[];
  submissionCount: number;
  isDisqualifiedOrCanceled: boolean;
}

export interface MarketingLeadOptions {
  requireEmail?: boolean; // default true
  deduplicate?: boolean; // default true
  excludeDisqualified?: boolean; // default false ("all leads")
}

export interface MarketingLeadStats {
  totalRawRowsScanned: number;
  rowsWithValidEmail: number;
  rowsPhoneOnly: number;
  rowsWithoutContact: number;
  uniqueEmailLeads: number;
  uniquePhoneOnlyLeads: number;
  exportedCount: number;
  withPhoneInExport: number;
  withNameInExport: number;
  disqualifiedInExport: number;
}

const VALID_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function cleanStrictEmail(raw: string): string {
  const norm = normalizeEmail(raw);
  if (!norm) return '';
  // Remove accidental angle brackets or trailing punctuation
  const stripped = norm.replace(/^[<"']+|[>"',;.:]+$/g, '');
  return VALID_EMAIL_RE.test(stripped) ? stripped : '';
}

export function formatReadablePhone(raw: string): string {
  const digits = normalizePhone(raw);
  if (!digits) return '';
  // Format Iranian mobile 989xxxxxxxxx -> 09xxxxxxxxx for local familiarity & CRM readability
  if (digits.startsWith('989') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  // International numbers keep + prefix when >10 digits and non-09
  if (!digits.startsWith('0') && digits.length >= 11) {
    return `+${digits}`;
  }
  return digits;
}

export function cleanPersonName(raw: string): string {
  const val = normalizeDigits(raw || '').replace(/\s+/g, ' ').trim();
  if (!val || val === '-' || val === '.' || /^#error/i.test(val) || /^null$/i.test(val)) {
    return '';
  }
  if (val.includes('@') || VALID_EMAIL_RE.test(val)) return '';
  if (/^\+?\d[\d\s\-().]{5,}$/.test(val)) return '';
  if (/^\d{1,4}[\/\-]\d{1,2}[\/\-]\d{1,4}/.test(val)) return '';
  if (/^\d+\s*\/\s*\d+$/.test(val)) return '';
  // Reject age brackets, residency countries, seniority labels, or long form sentences
  if (/^(زیر|بالای)\s*\d+|\d+\s*تا\s*\d+\s*سال$/i.test(val)) return '';
  if (/^(ایران|سایر|other|intern|junior|mid-level|senior|lead|manager|link)$/i.test(val)) return '';
  if (val.length > 48 || /[،.؟\n!:]/.test(val)) return '';
  return val;
}

interface ExtractedRawLead {
  email: string;
  phone: string;
  phoneNorm: string;
  name: string;
  sourceId: SourceId;
  canonicalService: CanonicalService;
  canonicalStage: CanonicalStage;
  rawStatus: string;
}

function extractRawLeadsFromInputs(inputs: RawSheetInput[]): ExtractedRawLead[] {
  const extracted: ExtractedRawLead[] = [];

  for (const src of inputs) {
    const rows = src.rows;
    if (!rows || rows.length === 0) continue;
    const topHeaders = (rows[0] ?? []).map((h) => h.trim());
    const looksLikeMasterCrm =
      topHeaders[34] === 'Service' ||
      topHeaders[35] === 'User Status' ||
      rows.slice(1, 30).some((r) => isMasterHeaderRow(r));

    if (looksLikeMasterCrm) {
      const { sections } = splitMasterCrmSections(rows);
      for (const sec of sections) {
        for (const r of sec.rows) {
          const cells = r.cells;
          const headers = sec.headers;
          const firstHeaderLower = (headers[0] ?? '').trim().toLowerCase();
          const secondHeaderLower = (headers[1] ?? '').trim().toLowerCase();
          const col0Val = (cells[0] ?? '').trim();
          const col1Val = (cells[1] ?? '').trim();
          const col2Val = (cells[2] ?? '').trim();
          const isShiftedTimestampRow =
            (firstHeaderLower === 'نام' || firstHeaderLower === 'name' || firstHeaderLower === 'timestamp') &&
            /^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(col0Val);
          const col0IsEmail = Boolean(cleanStrictEmail(col0Val));

          let email = '';
          let phone = '';
          let name = '';
          let headerOffset = 0;

          if (col0IsEmail) {
            email = cleanStrictEmail(col0Val);
          } else if (isShiftedTimestampRow) {
            if (cleanStrictEmail(col1Val)) {
              email = cleanStrictEmail(col1Val);
              if (secondHeaderLower.includes('امتیاز') || secondHeaderLower === 'score') {
                headerOffset = -1;
              }
            } else if (/^\d+\s*\/\s*\d+$/.test(col1Val) || cleanStrictEmail(col2Val)) {
              email = cleanStrictEmail(col2Val);
              name = cleanPersonName(cells[3] ?? '');
              phone = cells[4] ?? '';
              headerOffset = firstHeaderLower === 'نام' || firstHeaderLower === 'name' ? 2 : 0;
            } else {
              name = cleanPersonName(col1Val);
              email = cleanStrictEmail(col2Val);
              phone = cells[3] ?? '';
              headerOffset = 1;
            }
          }

          for (let col = 0; col < 10; col++) {
            if (col0IsEmail && col === 0) continue;
            if (isShiftedTimestampRow && headerOffset > 0 && col <= headerOffset + 2) continue;
            if (isShiftedTimestampRow && (col === 0 || (col === 1 && cleanStrictEmail(col1Val)))) continue;

            const hdrIdx = Math.max(0, col - headerOffset);
            const h = (headers[hdrIdx] ?? '').trim().toLowerCase();
            const val = (cells[col] ?? '').trim();
            if (!val) continue;

            const foundEmail = cleanStrictEmail(val);
            if (foundEmail) {
              if (!email) email = foundEmail;
              continue;
            }
            if (col <= 4 && !normalizePhone(phone) && normalizePhone(val) && !/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(val)) {
              phone = val;
              continue;
            }
            if (!name && (h === 'نام' || h === 'نام و نام خانوادگی' || h === 'name' || h === 'full name')) {
              const candidate = cleanPersonName(val);
              if (candidate) name = candidate;
            } else if (!phone && (h.includes('تلفن') || h.includes('phone') || h.includes('شماره تماس'))) {
              if (normalizePhone(val)) phone = val;
            }
          }

          const rawService = (cells[34] ?? '').trim();
          const rawStatus = (cells[35] ?? '').trim();
          const flowStatus = (cells[36] ?? '').trim();
          const detailNote = (cells[37] ?? '').trim();
          const canonicalService = mapService(rawService, sec.sectionName, '', DEFAULT_SCHEMA_MAPPING);
          const { stage } = mapStatusAndPayment(rawStatus, flowStatus, detailNote, '', '', '', DEFAULT_SCHEMA_MAPPING);

          extracted.push({
            email,
            phone: formatReadablePhone(phone),
            phoneNorm: normalizePhone(phone),
            name,
            sourceId: src.sourceId,
            canonicalService,
            canonicalStage: stage,
            rawStatus: rawStatus || 'نامشخص',
          });
        }
      }
    } else {
      const headers = topHeaders;
      const idxOf = (patterns: RegExp[]) => headers.findIndex((h) => patterns.some((p) => p.test(h)));
      const emailIdx = idxOf([/^email$/i, /^email address$/i, /^ایمیل$/i]);
      const altEmailIdx = headers.findIndex((h, i) => i !== emailIdx && /ایمیل|email/i.test(h));
      const nameIdx = idxOf([/^name$/i, /نام و نام خانوادگی/i, /^نام$/i]);
      const phoneIdx = idxOf([/^phone$/i, /شماره تماس/i, /تلفن/i]);
      const statusIdx = idxOf([/^status$/i, /وضعیت/i]);
      const programIdx = idxOf([/^program$/i, /^subject$/i, /در چه زمینه ای/i]);
      const finalProgramIdx = idxOf([/^final program$/i, /^program-final$/i, /^career-path-final$/i]);

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row.some((c) => c.trim() !== '')) continue;

        let email =
          cleanStrictEmail(emailIdx >= 0 ? row[emailIdx] ?? '' : '') ||
          cleanStrictEmail(altEmailIdx >= 0 ? row[altEmailIdx] ?? '' : '');
        if (!email) {
          for (const cell of row) {
            const match = (cell || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
            if (match) {
              const candidate = cleanStrictEmail(match[0]);
              if (candidate) {
                email = candidate;
                break;
              }
            }
          }
        }

        const rawPhone = phoneIdx >= 0 ? row[phoneIdx] ?? '' : '';
        const name = cleanPersonName(nameIdx >= 0 ? row[nameIdx] ?? '' : '');
        const rawStatus = statusIdx >= 0 ? (row[statusIdx] ?? '').trim() : '';
        const rawService =
          (programIdx >= 0 ? (row[programIdx] ?? '').trim() : '') ||
          (finalProgramIdx >= 0 ? (row[finalProgramIdx] ?? '').trim() : '');

        const canonicalService = mapService(rawService, src.tabName, '', DEFAULT_SCHEMA_MAPPING);
        const { stage } = mapStatusAndPayment(rawStatus, '', '', '', '', '', DEFAULT_SCHEMA_MAPPING);

        extracted.push({
          email,
          phone: formatReadablePhone(rawPhone),
          phoneNorm: normalizePhone(rawPhone),
          name,
          sourceId: src.sourceId,
          canonicalService,
          canonicalStage: stage,
          rawStatus: rawStatus || 'نامشخص',
        });
      }
    }
  }

  return extracted;
}

export function extractMarketingLeads(
  inputs: RawSheetInput[],
  options: MarketingLeadOptions = {}
): { leads: MarketingLeadRow[]; stats: MarketingLeadStats } {
  const requireEmail = options.requireEmail ?? true;
  const deduplicate = options.deduplicate ?? true;
  const excludeDisqualified = options.excludeDisqualified ?? false;

  const rawRows = extractRawLeadsFromInputs(inputs);
  let rowsWithValidEmail = 0;
  let rowsPhoneOnly = 0;
  let rowsWithoutContact = 0;

  for (const r of rawRows) {
    if (r.email) rowsWithValidEmail++;
    else if (r.phoneNorm) rowsPhoneOnly++;
    else rowsWithoutContact++;
  }

  // Track unique counts across full dataset regardless of export toggle
  const uniqueEmailSet = new Set<string>();
  const uniquePhoneOnlySet = new Set<string>();
  const emailToPhones = new Map<string, Set<string>>();
  for (const r of rawRows) {
    if (r.email) {
      uniqueEmailSet.add(r.email);
      if (r.phoneNorm) {
        const s = emailToPhones.get(r.email) ?? new Set<string>();
        s.add(r.phoneNorm);
        emailToPhones.set(r.email, s);
      }
    }
  }
  const knownPhonesLinkedToEmails = new Set<string>();
  for (const phones of emailToPhones.values()) {
    for (const p of phones) knownPhonesLinkedToEmails.add(p);
  }
  for (const r of rawRows) {
    if (!r.email && r.phoneNorm && !knownPhonesLinkedToEmails.has(r.phoneNorm)) {
      uniquePhoneOnlySet.add(r.phoneNorm);
    }
  }

  let workingLeads: MarketingLeadRow[] = [];

  if (deduplicate) {
    const byKey = new Map<string, MarketingLeadRow>();
    // Map known phoneNorm -> emailKey so a phone-only submission by an email lead merges into their email record
    const phoneToEmailKey = new Map<string, string>();
    for (const r of rawRows) {
      if (r.email && r.phoneNorm && !phoneToEmailKey.has(r.phoneNorm)) {
        phoneToEmailKey.set(r.phoneNorm, `email:${r.email}`);
      }
    }

    for (let i = 0; i < rawRows.length; i++) {
      const r = rawRows[i];
      if (!r.email && !r.phoneNorm) continue;

      let key = '';
      if (r.email) {
        key = `email:${r.email}`;
      } else if (r.phoneNorm && phoneToEmailKey.has(r.phoneNorm)) {
        key = phoneToEmailKey.get(r.phoneNorm)!;
      } else {
        if (requireEmail) continue;
        key = `phone:${r.phoneNorm}`;
      }

      const isDisq =
        r.canonicalStage === 'not_fit_or_disqualified' || r.canonicalStage === 'canceled_or_closed';

      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, {
          email: r.email,
          phone: r.phone,
          name: r.name,
          sources: [r.sourceId],
          canonicalServices: [r.canonicalService],
          latestStage: r.canonicalStage,
          rawStatuses: r.rawStatus && r.rawStatus !== 'نامشخص' ? [r.rawStatus] : [],
          submissionCount: 1,
          isDisqualifiedOrCanceled: isDisq,
        });
      } else {
        if (!existing.phone && r.phone) existing.phone = r.phone;
        if (!existing.name && r.name) existing.name = r.name;
        // Prefer longer full name (e.g. "علی محمدی" over "علی")
        else if (r.name && r.name.length > existing.name.length && existing.name.split(' ').length < 2) {
          existing.name = r.name;
        }
        if (!existing.sources.includes(r.sourceId)) existing.sources.push(r.sourceId);
        if (!existing.canonicalServices.includes(r.canonicalService)) {
          existing.canonicalServices.push(r.canonicalService);
        }
        if (r.rawStatus && r.rawStatus !== 'نامشخص' && !existing.rawStatuses.includes(r.rawStatus)) {
          existing.rawStatuses.push(r.rawStatus);
        }
        existing.latestStage = r.canonicalStage !== 'unknown' ? r.canonicalStage : existing.latestStage;
        // Mark disqualified ONLY if ALL submissions for this lead are disqualified/canceled
        existing.isDisqualifiedOrCanceled = existing.isDisqualifiedOrCanceled && isDisq;
        existing.submissionCount += 1;
      }
    }

    workingLeads = [...byKey.values()];
  } else {
    workingLeads = rawRows
      .filter((r) => (!requireEmail || Boolean(r.email)) && Boolean(r.email || r.phoneNorm))
      .map((r) => ({
        email: r.email,
        phone: r.phone,
        name: r.name,
        sources: [r.sourceId],
        canonicalServices: [r.canonicalService],
        latestStage: r.canonicalStage,
        rawStatuses: r.rawStatus && r.rawStatus !== 'نامشخص' ? [r.rawStatus] : [],
        submissionCount: 1,
        isDisqualifiedOrCanceled:
          r.canonicalStage === 'not_fit_or_disqualified' || r.canonicalStage === 'canceled_or_closed',
      }));
  }

  if (excludeDisqualified) {
    workingLeads = workingLeads.filter((l) => !l.isDisqualifiedOrCanceled);
  }

  // Sort leads with valid email first, then with phone & name completeness
  workingLeads.sort((a, b) => {
    const aHasEmail = a.email ? 1 : 0;
    const bHasEmail = b.email ? 1 : 0;
    if (aHasEmail !== bHasEmail) return bHasEmail - aHasEmail;
    const aCompleteness = (a.phone ? 1 : 0) + (a.name ? 1 : 0);
    const bCompleteness = (b.phone ? 1 : 0) + (b.name ? 1 : 0);
    if (aCompleteness !== bCompleteness) return bCompleteness - aCompleteness;
    return a.email.localeCompare(b.email);
  });

  return {
    leads: workingLeads,
    stats: {
      totalRawRowsScanned: rawRows.length,
      rowsWithValidEmail,
      rowsPhoneOnly,
      rowsWithoutContact,
      uniqueEmailLeads: uniqueEmailSet.size,
      uniquePhoneOnlyLeads: uniquePhoneOnlySet.size,
      exportedCount: workingLeads.length,
      withPhoneInExport: workingLeads.filter((l) => Boolean(l.phone)).length,
      withNameInExport: workingLeads.filter((l) => Boolean(l.name)).length,
      disqualifiedInExport: workingLeads.filter((l) => l.isDisqualifiedOrCanceled).length,
    },
  };
}

export function leadsToCsv(leads: MarketingLeadRow[], includeSegments = false): string {
  const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
  const headers = includeSegments
    ? ['ایمیل', 'شماره تماس', 'نام', 'منبع CRM', 'سرویس‌های درخواستی', 'آخرین مرحله قیف', 'تعداد ثبت‌نام']
    : ['ایمیل', 'شماره تماس', 'نام'];

  const lines = [
    headers.map(esc).join(','),
    ...leads.map((l) => {
      const base = [l.email, l.phone, l.name];
      if (!includeSegments) return base.map(esc).join(',');
      return [
        ...base,
        l.sources.join(' | '),
        l.canonicalServices.map((s) => SERVICE_LABELS_FA[s] ?? s).join(' | '),
        STAGE_LABELS_FA[l.latestStage] ?? l.latestStage,
        String(l.submissionCount),
      ]
        .map(esc)
        .join(',');
    }),
  ];

  // Prefix UTF-8 BOM so Persian headers/names open cleanly in Excel & Google Sheets
  return '\uFEFF' + lines.join('\r\n');
}

export function leadsToXlsxBuffer(leads: MarketingLeadRow[], includeSegments = false): Buffer {
  const headers = includeSegments
    ? ['ایمیل', 'شماره تماس', 'نام', 'منبع CRM', 'سرویس‌های درخواستی', 'آخرین مرحله قیف', 'تعداد ثبت‌نام']
    : ['ایمیل', 'شماره تماس', 'نام'];

  const aoa: string[][] = [
    headers,
    ...leads.map((l) =>
      includeSegments
        ? [
            l.email,
            l.phone,
            l.name,
            l.sources.join(' | '),
            l.canonicalServices.map((s) => SERVICE_LABELS_FA[s] ?? s).join(' | '),
            STAGE_LABELS_FA[l.latestStage] ?? l.latestStage,
            String(l.submissionCount),
          ]
        : [l.email, l.phone, l.name]
    ),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = includeSegments
    ? [{ wch: 32 }, { wch: 18 }, { wch: 24 }, { wch: 22 }, { wch: 34 }, { wch: 26 }, { wch: 12 }]
    : [{ wch: 34 }, { wch: 18 }, { wch: 26 }];

  // Force text cell type on Phone column (col index 1) so leading '0' in 0912... is never stripped
  for (let r = 1; r < aoa.length; r++) {
    const addr = XLSX.utils.encode_cell({ r, c: 1 });
    const cell = ws[addr];
    if (cell) {
      cell.t = 's';
      cell.z = '@';
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Email_Marketing_Leads');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
