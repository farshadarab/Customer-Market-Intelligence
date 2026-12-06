import type {
  CompetitorBenchmark,
  CustomerLanguageItem,
  MarketIndicator,
  MarketOpportunity,
  MarketResearchBundle,
  MarketSegment,
} from './types.ts';

/**
 * RFC 4180 compliant CSV parser supporting embedded newlines, escaped double quotes,
 * UTF-8 BOM stripping, and arbitrary column widths.
 */
export function parseCsv(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export interface ParsedMasterSection {
  sectionName: string;
  startRow: number; // 1-based sheet row
  headers: string[];
  rows: Array<{
    rowNumber: number; // 1-based sheet row
    cells: string[];
  }>;
}

const KNOWN_HEADER_FIRST_CELLS = new Set([
  'نام',
  'timestamp',
  'ایمیل',
  'email',
  'full name',
  'name',
  'date',
  'تاریخ',
]);

const SECTION_MARKER_REGEX =
  /^(IRN|INT)\s*-\s*.*Forms Data$|^User Journey Map\s*-|^Work Expreience$|^Internatioanlizaton$/i;

export function isMasterHeaderRow(row: string[]): boolean {
  const c0 = (row[0] ?? '').trim().toLowerCase();
  const c1 = (row[1] ?? '').trim().toLowerCase();
  const c2 = (row[2] ?? '').trim().toLowerCase();
  const c34 = (row[34] ?? '').trim();

  if (SECTION_MARKER_REGEX.test(c34)) {
    const looksLikeFieldHeader =
      KNOWN_HEADER_FIRST_CELLS.has(c0) ||
      ((c1 === 'ایمیل' || c1 === 'email' || c1 === 'score' || c1 === 'نام و نام خانوادگی') &&
        !c1.includes('@'));
    if (looksLikeFieldHeader) return true;
  }

  if (
    KNOWN_HEADER_FIRST_CELLS.has(c0) &&
    (c1.includes('ایمیل') || c1.includes('email') || c1 === 'score' || c2.includes('نام'))
  ) {
    return true;
  }

  return false;
}

/**
 * Master CRM stacks multiple form schemas inside a single spreadsheet tab,
 * re-declaring column headers for cols 0..33 at section boundaries while keeping
 * CRM workflow columns in cols 34..45.
 */
export function splitMasterCrmSections(rows: string[][]): {
  crmMetaHeaders: string[];
  sections: ParsedMasterSection[];
} {
  if (rows.length === 0) {
    return { crmMetaHeaders: [], sections: [] };
  }

  const topHeader = rows[0] ?? [];
  const crmMetaHeaders = topHeader.slice(34).map((h) => h.trim());

  const sections: ParsedMasterSection[] = [];
  let currentSection: ParsedMasterSection | null = null;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const hasAnyValue = row.some((cell) => cell.trim() !== '');
    if (!hasAnyValue) continue;

    if (isMasterHeaderRow(row)) {
      const marker = (row[34] ?? '').trim();
      const sectionName = marker || `Section_Row_${i + 1}`;
      currentSection = {
        sectionName,
        startRow: i + 1,
        headers: row.slice(0, 34).map((h) => h.trim()),
        rows: [],
      };
      sections.push(currentSection);
      continue;
    }

    // Ignore pure empty link-only stub rows (e.g. ",,,,10/31/26,,Link,,,,")
    const leadIdentityOrContent = row
      .slice(0, 39)
      .some((cell, idx) => idx !== 39 && cell.trim() !== '');
    if (!leadIdentityOrContent) continue;

    if (!currentSection) {
      currentSection = {
        sectionName: (row[34] ?? '').trim() || 'Default Section',
        startRow: i + 1,
        headers: topHeader.slice(0, 34).map((h) => h.trim()),
        rows: [],
      };
      sections.push(currentSection);
    }

    currentSection.rows.push({
      rowNumber: i + 1,
      cells: row,
    });
  }

  return { crmMetaHeaders, sections };
}

function csvRowsToObjects<T>(csvBlock: string): T[] {
  const parsed = parseCsv(csvBlock.trim());
  if (parsed.length < 2) return [];
  const headers = parsed[0].map((h) => h.trim());
  const out: T[] = [];
  for (let i = 1; i < parsed.length; i++) {
    const r = parsed[i];
    if (!r.some((c) => c.trim() !== '')) continue;
    const obj: Record<string, string | number> = {};
    headers.forEach((h, idx) => {
      if (!h) return;
      obj[h] = (r[idx] ?? '').trim();
    });
    out.push(obj as unknown as T);
  }
  return out;
}

function extractBlockBetween(text: string, startMarker: string, endMarkerRegex: RegExp): string {
  const startIdx = text.indexOf(startMarker);
  if (startIdx === -1) return '';
  const afterStart = text.slice(startIdx + startMarker.length);
  const match = afterStart.match(endMarkerRegex);
  const block = match && match.index !== undefined ? afterStart.slice(0, match.index) : afterStart;
  return block.trim();
}

export function parseMarketResearchBundleText(
  rawText: string,
  sourceName = 'Iran Market Intelligence Report'
): MarketResearchBundle {
  const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

  const indBlock = extractBlockBetween(
    text,
    'A. فایل market_indicators.csv',
    /\n\s*B\. فایل market_segments\.csv/
  );
  const segBlock = extractBlockBetween(
    text,
    'B. فایل market_segments.csv',
    /\n\s*C\. فایل market_opportunities\.csv/
  );
  const oppBlock = extractBlockBetween(
    text,
    'C. فایل market_opportunities.csv',
    /\n\s*D\. فایل competitor_benchmark\.csv/
  );
  const compBlock = extractBlockBetween(
    text,
    'D. فایل competitor_benchmark.csv',
    /\n\s*E\. فایل customer_language\.csv/
  );
  const langBlock = extractBlockBetween(
    text,
    'E. فایل customer_language.csv',
    /\n\s*F\. فایل market_research_bundle\.json/
  );
  const jsonBlockRaw = extractBlockBetween(
    text,
    'F. فایل market_research_bundle.json',
    /\n_{4,}|$/
  );

  const indicators = csvRowsToObjects<MarketIndicator>(indBlock);
  const segments = csvRowsToObjects<MarketSegment>(segBlock);
  const rawOpportunities = csvRowsToObjects<Record<string, string>>(oppBlock);
  const opportunities: MarketOpportunity[] = rawOpportunities.map((o) => ({
    opportunity_id: o.opportunity_id ?? '',
    opportunity_name: o.opportunity_name ?? '',
    target_segment: o.target_segment ?? '',
    problem: o.problem ?? '',
    desired_outcome: o.desired_outcome ?? '',
    demand_score: Number(o.demand_score) || 0,
    urgency_score: Number(o.urgency_score) || 0,
    willingness_to_pay_score: Number(o.willingness_to_pay_score) || 0,
    reachability_score: Number(o.reachability_score) || 0,
    outcome_score: Number(o.outcome_score) || 0,
    format_fit_score: Number(o.format_fit_score) || 0,
    market_fit_score: Number(o.market_fit_score) || 0,
    mentor_supply_score: Number(o.mentor_supply_score) || 0,
    total_score: Number(o.total_score) || 0,
    evidence_level: o.evidence_level ?? 'Moderate',
    risks: o.risks ?? '',
    source_refs: o.source_refs ?? '',
  }));

  const competitors = csvRowsToObjects<CompetitorBenchmark>(compBlock);
  const customerLanguage = csvRowsToObjects<CustomerLanguageItem>(langBlock);

  let bundleJson: MarketResearchBundle['bundleJson'] = {};
  if (jsonBlockRaw) {
    const firstBrace = jsonBlockRaw.indexOf('{');
    const lastBrace = jsonBlockRaw.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        bundleJson = JSON.parse(jsonBlockRaw.slice(firstBrace, lastBrace + 1));
      } catch {
        bundleJson = {};
      }
    }
  }

  return {
    loadedAt: new Date().toISOString(),
    sourceName,
    indicators,
    segments,
    opportunities,
    competitors,
    customerLanguage,
    bundleJson,
  };
}
