import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import * as XLSX from 'xlsx';
import { GoogleGenAI } from '@google/genai';
import { parseMarketResearchBundleText } from './src/lib/analytics/csvParser.ts';
import {
  DEFAULT_SCHEMA_MAPPING,
  normalizeAllSources,
  parseCsvSource,
} from './src/lib/analytics/normalizer.ts';
import type { RawSheetInput } from './src/lib/analytics/normalizer.ts';
import {
  applyGlobalFilters,
  buildTrackComparison,
  computeKpis,
  computeNeedsMatrix,
  computePeriodBreakdown,
  computePersonaClusters,
  DEFAULT_FILTERS,
  SERVICE_LABELS_FA,
  STAGE_LABELS_FA,
} from './src/lib/analytics/metricsEngine.ts';
import {
  extractMarketingLeads,
  leadsToCsv,
  leadsToXlsxBuffer,
} from './src/lib/analytics/leadMarketingSheet.ts';
import {
  buildIntlContentIntelligencePack,
  intlContentPackToCsv,
  intlContentPackToMarkdown,
  intlContentPackToXlsxBuffer,
} from './src/lib/analytics/intlContentIntelligence.ts';
import type { IntlContentScope } from './src/lib/analytics/intlContentIntelligence.ts';
import type {
  DashboardPayload,
  GlobalFilters,
  MarketResearchBundle,
  SchemaMappingConfig,
  SheetCommentItem,
  SnapshotVersion,
  SourceId,
} from './src/lib/analytics/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_ASSETS_DIR = path.join(process.cwd(), 'public', 'assets', 'aistudio');
const DIST_ASSETS_DIR = path.join(process.cwd(), 'dist', 'assets', 'aistudio');
const ASSETS_DIR = fs.existsSync(PUBLIC_ASSETS_DIR) ? PUBLIC_ASSETS_DIR : DIST_ASSETS_DIR;

function loadPreloadedSnapshots(): {
  rawInputs: RawSheetInput[];
  market: MarketResearchBundle;
} {
  const nowIso = new Date().toISOString();
  const masterCsv = fs.readFileSync(path.join(ASSETS_DIR, 'Master_CRM_415411c5'), 'utf8');
  const midCsv = fs.readFileSync(
    path.join(ASSETS_DIR, 'GoalEarn_User_Data-GoalEarn_de3ef18c.ir'),
    'utf8'
  );
  const oldCsv = fs.readFileSync(path.join(ASSETS_DIR, 'User-flow-Goalearn_bc82f0d1'), 'utf8');
  const marketRaw = fs.readFileSync(
    path.join(
      ASSETS_DIR,
      'Response___________________________________________________________GoalEarn__00b9d413'
    ),
    'utf8'
  );

  const rawInputs: RawSheetInput[] = [
    parseCsvSource(masterCsv, {
      sourceId: 'CRM_1_NEW',
      sourceLabel: 'CRM 1 — جدید (سال اخیر)',
      spreadsheetName: 'Master CRM (Snapshot)',
      sourceUrl: 'snapshot://Master_CRM_415411c5',
      tabName: 'Master CRM',
      sheetId: 'snapshot-0',
      dataOrigin: 'snapshot',
      retrievedAt: nowIso,
    }),
    parseCsvSource(midCsv, {
      sourceId: 'CRM_2_MID',
      sourceLabel: 'CRM 2 — میانی (۲ سال اخیر)',
      spreadsheetName: 'GoalEarn User Data-GoalEarn.ir (Snapshot)',
      sourceUrl: 'snapshot://GoalEarn_User_Data-GoalEarn.ir',
      tabName: 'GoalEarn.ir',
      sheetId: 'snapshot-0',
      dataOrigin: 'snapshot',
      retrievedAt: nowIso,
    }),
    parseCsvSource(oldCsv, {
      sourceId: 'CRM_3_OLD',
      sourceLabel: 'CRM 3 — قدیمی (۲ تا ۴ سال پیش)',
      spreadsheetName: 'User-flow-Goalearn (Snapshot)',
      sourceUrl: 'snapshot://User-flow-Goalearn',
      tabName: 'User Flow',
      sheetId: 'snapshot-0',
      dataOrigin: 'snapshot',
      retrievedAt: nowIso,
    }),
  ];

  const market = parseMarketResearchBundleText(
    marketRaw,
    'گزارش جامع هوشمندی بازار ایران و تحقیقات تقاضای مشتریان (GoalEarn)'
  );

  return { rawInputs, market };
}

interface ServerStore {
  rawInputs: RawSheetInput[];
  market: MarketResearchBundle;
  mappingConfig: SchemaMappingConfig;
  snapshotHistory: SnapshotVersion[];
  sheetUrls: { crm1: string; crm2: string; crm3: string };
  payload: DashboardPayload;
}

function buildPayload(
  rawInputs: RawSheetInput[],
  market: MarketResearchBundle,
  mappingConfig: SchemaMappingConfig,
  snapshotHistory: SnapshotVersion[],
  sheetUrls: { crm1: string; crm2: string; crm3: string },
  snapshotLabel: string,
  origin: SnapshotVersion['dataOrigin']
): { payload: DashboardPayload; nextHistory: SnapshotVersion[] } {
  const normalized = normalizeAllSources(rawInputs, mappingConfig);
  const kpis = computeKpis(normalized.records);
  const commentsTotal = normalized.inventory.reduce((acc, i) => acc + i.commentsCount, 0);

  const version: SnapshotVersion = {
    versionId: `VER-${Date.now()}`,
    createdAt: new Date().toISOString(),
    label: snapshotLabel,
    dataOrigin: origin,
    totalRawRecords: kpis.totalRawRecords,
    uniquePeople: kpis.uniquePeople,
    paidOrActiveCount: kpis.paidCount + kpis.partialPaidCount,
    commentsCount: commentsTotal,
  };

  const nextHistory = [version, ...snapshotHistory].slice(0, 12);

  return {
    nextHistory,
    payload: {
      records: normalized.records,
      inventory: normalized.inventory,
      validation: normalized.validation,
      unlinkedComments: normalized.unlinkedComments,
      market,
      mappingConfig,
      snapshotHistory: nextHistory,
      activeSnapshot: version,
      sheetUrls,
    },
  };
}

function createInitialStore(): ServerStore {
  const { rawInputs, market } = loadPreloadedSnapshots();
  const mappingConfig = structuredClone(DEFAULT_SCHEMA_MAPPING);
  const sheetUrls = { crm1: '', crm2: '', crm3: '' };
  const built = buildPayload(
    rawInputs,
    market,
    mappingConfig,
    [],
    sheetUrls,
    'اسنپ‌شات پایه ۳ CRM + پژوهش بازار ایران',
    'snapshot'
  );
  return {
    rawInputs,
    market,
    mappingConfig,
    snapshotHistory: built.nextHistory,
    sheetUrls,
    payload: built.payload,
  };
}

let store: ServerStore = createInitialStore();

interface RuntimeApiKeyState {
  hashHex: string;
  suffix: string;
  createdAt: string;
}

let runtimeContentApiKey: RuntimeApiKeyState | null = null;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function constantTimeHashMatch(candidatePlaintext: string, expectedHashHex: string): boolean {
  const candidateBuf = Buffer.from(sha256Hex(candidatePlaintext), 'hex');
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

function extractRequestApiKey(req: express.Request): string {
  const headerKey = req.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function parseContentScope(raw: unknown): IntlContentScope {
  return raw === 'exclude_iran_domestic' ? 'exclude_iran_domestic' : 'strict_international';
}

function parseOptionalPersona(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'ALL') return undefined;
  return /^PERSONA_[A-Z0-9_]+$/.test(trimmed) ? trimmed : undefined;
}

class GoogleApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function extractSpreadsheetId(urlOrId: string): string | null {
  const trimmed = (urlOrId || '').trim();
  if (!trimmed) return null;
  const pathMatch = trimmed.match(/\/(?:spreadsheets|file)(?:\/u\/\d+)?\/d\/([a-zA-Z0-9-_]+)/);
  if (pathMatch) return pathMatch[1];
  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9-_]+)/);
  if (queryMatch) return queryMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

function colIndexToA1(colZeroBased: number): string {
  if (colZeroBased < 0) return '';
  let n = colZeroBased + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function parseAnchorToCell(
  anchorRaw: string | undefined,
  sheetIdToTitle: Map<string, string>,
  defaultTabTitle: string
): { tabName: string; rowNumber: number | null; cellRef: string | null } {
  if (!anchorRaw) {
    return { tabName: defaultTabTitle, rowNumber: null, cellRef: null };
  }
  try {
    const parsed = JSON.parse(anchorRaw);
    if (typeof parsed === 'object' && parsed !== null) {
      const sheetId = parsed.uid !== undefined ? String(parsed.uid) : undefined;
      const tabName = (sheetId && sheetIdToTitle.get(sheetId)) || defaultTabTitle;
      const r = typeof parsed.r === 'number' ? parsed.r + 1 : null;
      const c = typeof parsed.c === 'number' ? parsed.c : null;
      const colLetter = c !== null && c >= 0 ? colIndexToA1(c) : '';
      const cellRef = r !== null && colLetter ? `${colLetter}${r}` : null;
      if (r !== null) {
        return { tabName, rowNumber: r, cellRef };
      }
      if (typeof parsed.range === 'string') {
        const rowMatch = parsed.range.match(/(\d+)/);
        return {
          tabName,
          rowNumber: rowMatch ? Number(rowMatch[1]) : null,
          cellRef: parsed.range,
        };
      }
    }
  } catch {
    const m = anchorRaw.match(/([A-Z]+)(\d+)/i);
    if (m) {
      return {
        tabName: defaultTabTitle,
        rowNumber: Number(m[2]),
        cellRef: `${m[1].toUpperCase()}${m[2]}`,
      };
    }
  }
  return { tabName: defaultTabTitle, rowNumber: null, cellRef: null };
}

function formatGoogleApiFailure(status: number, errBody: string, contextLabel: string): GoogleApiError {
  if (status === 401) {
    return new GoogleApiError(
      401,
      'نشست یا توکن دسترسی گوگل منقضی شده است. لطفاً مجدداً روی «Sign in with Google» کلیک کنید.'
    );
  }
  if (status === 403) {
    if (/has not been used in project|disabled/i.test(errBody)) {
      return new GoogleApiError(
        403,
        `سرویس Google API برای این پروژه فعال نشده است (${contextLabel}). در Google Cloud Console سرویس‌های Google Sheets API و Google Drive API را فعال کنید.`
      );
    }
    return new GoogleApiError(
      403,
      `حساب گوگل متصل دسترسی خواندن ${contextLabel} را ندارد (403). مطمئن شوید شیت با این حساب به اشتراک گذاشته شده و مجوزها تیک خورده‌اند.`
    );
  }
  if (status === 400 && /not supported for this document/i.test(errBody)) {
    return new GoogleApiError(
      400,
      `فایل انتخاب‌شده برای ${contextLabel} یک فایل Excel (.xlsx) ذخیره‌شده در Drive است و Google Sheet بومی نیست. آن را در Google Sheets با گزینه Save as Google Sheets ذخیره کنید یا از بخش آپلود XLSX استفاده کنید.`
    );
  }
  if (status === 404) {
    return new GoogleApiError(404, `شیت ${contextLabel} یافت نشد (404). لینک یا شناسه شیت را بررسی کنید.`);
  }
  return new GoogleApiError(status >= 400 ? status : 502, `خطای Google API (${status}): ${errBody.slice(0, 220)}`);
}

async function fetchGoogleSheetWithComments(
  spreadsheetId: string,
  sourceId: SourceId,
  sourceLabel: string,
  sourceUrl: string,
  bearerToken: string
): Promise<RawSheetInput[]> {
  const retrievedAt = new Date().toISOString();

  // 1. Fetch spreadsheet metadata and tab list
  const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets(properties(sheetId,title,sheetType,gridProperties(rowCount,columnCount)))`;

  const metaResp = await fetch(metaUrl, {
    headers: { Authorization: bearerToken },
  });
  if (!metaResp.ok) {
    const errBody = await metaResp.text();
    throw formatGoogleApiFailure(metaResp.status, errBody, sourceLabel);
  }
  const metaData = (await metaResp.json()) as {
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        sheetType?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  };

  const spreadsheetName = metaData.properties?.title || spreadsheetId;
  const sheetTabs = (metaData.sheets ?? []).filter(
    (t) => t.properties?.sheetType !== 'OBJECT'
  );
  const sheetIdToTitle = new Map<string, string>();
  for (const t of sheetTabs) {
    if (t.properties?.sheetId !== undefined && t.properties?.title) {
      sheetIdToTitle.set(String(t.properties.sheetId), t.properties.title);
    }
  }

  // 2. Batch-fetch formatted cell values across all discovered tabs
  const valuesByTab = new Map<string, string[][]>();
  if (sheetTabs.length > 0) {
    const batchUrl = new URL(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchGet`
    );
    batchUrl.searchParams.set('valueRenderOption', 'FORMATTED_VALUE');
    batchUrl.searchParams.set('majorDimension', 'ROWS');
    for (const t of sheetTabs) {
      const title = t.properties?.title || 'Sheet1';
      batchUrl.searchParams.append('ranges', `'${title.replace(/'/g, "''")}'`);
    }

    const valResp = await fetch(batchUrl.toString(), {
      headers: { Authorization: bearerToken },
    });
    if (!valResp.ok) {
      const errBody = await valResp.text();
      throw formatGoogleApiFailure(valResp.status, errBody, sourceLabel);
    }
    const valJson = (await valResp.json()) as {
      valueRanges?: Array<{ range?: string; values?: unknown[][] }>;
    };
    sheetTabs.forEach((tab, idx) => {
      const tabTitle = tab.properties?.title || `Sheet${idx + 1}`;
      const rawRows = valJson.valueRanges?.[idx]?.values ?? [];
      valuesByTab.set(
        tabTitle,
        rawRows.map((r) => r.map((c) => String(c ?? '')))
      );
    });
  }

  // 3. Best-effort bounded fetch of cell-level notes (non-fatal on large grids)
  const notesByTab = new Map<string, Array<{ rowNumber: number; colIndex: number; note: string }>>();
  try {
    const populatedTabs = sheetTabs.filter((t) => {
      const title = t.properties?.title || '';
      return (valuesByTab.get(title)?.length ?? 0) > 0;
    });
    if (populatedTabs.length > 0) {
      const notesUrl = new URL(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`
      );
      notesUrl.searchParams.set('includeGridData', 'true');
      notesUrl.searchParams.set(
        'fields',
        'sheets(properties(title),data(rowData(values(note))))'
      );
      for (const t of populatedTabs) {
        const title = t.properties?.title || 'Sheet1';
        const rowLen = Math.min(valuesByTab.get(title)?.length ?? 1, 2500);
        notesUrl.searchParams.append('ranges', `'${title.replace(/'/g, "''")}'!A1:AZ${rowLen}`);
      }
      const notesResp = await fetch(notesUrl.toString(), {
        headers: { Authorization: bearerToken },
      });
      if (notesResp.ok) {
        const notesJson = (await notesResp.json()) as {
          sheets?: Array<{
            properties?: { title?: string };
            data?: Array<{
              rowData?: Array<{
                values?: Array<{ note?: string }>;
              }>;
            }>;
          }>;
        };
        for (const st of notesJson.sheets ?? []) {
          const tTitle = st.properties?.title || '';
          const rowData = st.data?.[0]?.rowData ?? [];
          const list: Array<{ rowNumber: number; colIndex: number; note: string }> = [];
          rowData.forEach((r, rIdx) => {
            (r.values ?? []).forEach((cell, cIdx) => {
              if (cell.note && cell.note.trim()) {
                list.push({ rowNumber: rIdx + 1, colIndex: cIdx, note: cell.note.trim() });
              }
            });
          });
          notesByTab.set(tTitle, list);
        }
      }
    }
  } catch {
    // Non-fatal: values still processed cleanly
  }

  // 4. Fetch Google Drive Comments & Replies (equivalent to COMMENTS_VIEW_MODE_INCLUDED)
  const commentsByTab = new Map<string, SheetCommentItem[]>();
  const defaultTab = sheetTabs[0]?.properties?.title || 'Sheet1';
  let commentsAccessError: string | undefined;
  let nextPageToken: string | undefined;
  do {
    const driveUrl = new URL(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}/comments`
    );
    driveUrl.searchParams.set(
      'fields',
      'nextPageToken,comments(id,author(displayName),content,createdTime,modifiedTime,resolved,anchor,replies(author(displayName),content,createdTime))'
    );
    driveUrl.searchParams.set('includeDeleted', 'false');
    driveUrl.searchParams.set('pageSize', '100');
    if (nextPageToken) driveUrl.searchParams.set('pageToken', nextPageToken);

    const commResp = await fetch(driveUrl.toString(), {
      headers: { Authorization: bearerToken },
    });
    if (!commResp.ok) {
      const errTxt = await commResp.text().catch(() => '');
      commentsAccessError =
        commResp.status === 403 && /has not been used|disabled/i.test(errTxt)
          ? 'Google Drive API برای دریافت کامنت‌ها فعال نیست (403)'
          : `دسترسی به Drive Comments برقرار نشد (HTTP ${commResp.status})`;
      break;
    }
    const commJson = (await commResp.json()) as {
      nextPageToken?: string;
      comments?: Array<{
        id: string;
        author?: { displayName?: string };
        content?: string;
        createdTime?: string;
        modifiedTime?: string;
        resolved?: boolean;
        anchor?: string;
        replies?: Array<{
          author?: { displayName?: string };
          content?: string;
          createdTime?: string;
        }>;
      }>;
    };

    for (const c of commJson.comments ?? []) {
      const anchored = parseAnchorToCell(c.anchor, sheetIdToTitle, defaultTab);
      const item: SheetCommentItem = {
        commentId: c.id,
        sourceId,
        spreadsheetName,
        tabName: anchored.tabName,
        rowNumber: anchored.rowNumber,
        cellRef: anchored.cellRef,
        linkedRecordId: null,
        isLinked: false,
        author: c.author?.displayName || 'کاربر گوگل',
        createdTime: c.createdTime || '',
        modifiedTime: c.modifiedTime,
        resolved: Boolean(c.resolved),
        content: c.content || '',
        replies: (c.replies ?? []).map((rep) => ({
          author: rep.author?.displayName || 'کاربر گوگل',
          createdTime: rep.createdTime || '',
          content: rep.content || '',
        })),
        textCategory: 'internal_team_comment',
      };
      const arr = commentsByTab.get(anchored.tabName) ?? [];
      arr.push(item);
      commentsByTab.set(anchored.tabName, arr);
    }

    nextPageToken = commJson.nextPageToken;
  } while (nextPageToken);

  const tabInputs: RawSheetInput[] = [];
  for (const tab of sheetTabs) {
    const tabName = tab.properties?.title || 'Sheet';
    const sheetId = String(tab.properties?.sheetId ?? '0');
    const rows = valuesByTab.get(tabName) ?? [];
    if (rows.length === 0) continue;

    tabInputs.push({
      sourceId,
      sourceLabel,
      spreadsheetName,
      sourceUrl,
      tabName,
      sheetId,
      dataOrigin: 'live_google_sheets',
      retrievedAt,
      rows,
      cellNotes: notesByTab.get(tabName) ?? [],
      comments: commentsByTab.get(tabName) ?? [],
      commentsAccessError,
    });
  }

  return tabInputs;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/dashboard', (_req, res) => {
    res.json(store.payload);
  });

  app.get('/api/sources/drive-sheets', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          error: 'توکن احراز هویت گوگل ارسال نشده است. لطفاً ابتدا با حساب گوگل وارد شوید.',
        });
        return;
      }

      const driveUrl = new URL('https://www.googleapis.com/drive/v3/files');
      driveUrl.searchParams.set(
        'q',
        "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
      );
      driveUrl.searchParams.set(
        'fields',
        'files(id,name,modifiedTime,webViewLink)'
      );
      driveUrl.searchParams.set('orderBy', 'modifiedTime desc');
      driveUrl.searchParams.set('pageSize', '30');

      const resp = await fetch(driveUrl.toString(), {
        headers: { Authorization: authHeader },
      });
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        const apiErr = formatGoogleApiFailure(resp.status, errBody, 'فهرست فایل‌های Google Drive');
        res.status(apiErr.status).json({ error: apiErr.message });
        return;
      }

      const data = (await resp.json()) as {
        files?: Array<{
          id: string;
          name: string;
          modifiedTime?: string;
          webViewLink?: string;
        }>;
      };
      res.json({ files: data.files ?? [] });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطا در خواندن فهرست فایل‌های Google Drive';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/sources/sync-google-sheets', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          error: 'توکن احراز هویت گوگل ارسال نشده است. لطفاً ابتدا با حساب گوگل وارد شوید.',
        });
        return;
      }

      const urls = (req.body?.urls ?? {}) as {
        crm1?: string;
        crm2?: string;
        crm3?: string;
      };

      const targets: Array<{
        sourceId: SourceId;
        label: string;
        url: string;
      }> = [
        { sourceId: 'CRM_1_NEW', label: 'CRM 1 — جدید (Google Sheets)', url: urls.crm1 || '' },
        { sourceId: 'CRM_2_MID', label: 'CRM 2 — میانی (Google Sheets)', url: urls.crm2 || '' },
        { sourceId: 'CRM_3_OLD', label: 'CRM 3 — قدیمی (Google Sheets)', url: urls.crm3 || '' },
      ].filter((t) => t.url.trim() !== '');

      if (targets.length === 0) {
        res.status(400).json({ error: 'حداقل یک لینک یا شناسه Google Sheet معتبر وارد کنید.' });
        return;
      }

      const nextInputs = [...store.rawInputs];
      for (const target of targets) {
        const id = extractSpreadsheetId(target.url);
        if (!id) {
          res.status(400).json({
            error: `لینک یا شناسه نامعتبر برای ${target.label}: ${target.url}`,
          });
          return;
        }
        const fetchedTabs = await fetchGoogleSheetWithComments(
          id,
          target.sourceId,
          target.label,
          target.url,
          authHeader
        );
        if (fetchedTabs.length === 0) {
          res.status(400).json({
            error: `شیت ${target.label} هیچ تب دارای داده فعالی نداشت.`,
          });
          return;
        }
        const filtered = nextInputs.filter((x) => x.sourceId !== target.sourceId);
        nextInputs.length = 0;
        nextInputs.push(...filtered, ...fetchedTabs);
      }

      store.rawInputs = nextInputs;
      store.sheetUrls = {
        crm1: urls.crm1?.trim() || store.sheetUrls.crm1,
        crm2: urls.crm2?.trim() || store.sheetUrls.crm2,
        crm3: urls.crm3?.trim() || store.sheetUrls.crm3,
      };
      const built = buildPayload(
        store.rawInputs,
        store.market,
        store.mappingConfig,
        store.snapshotHistory,
        store.sheetUrls,
        `همگام‌سازی زنده Google Sheets (${targets.map((t) => t.sourceId).join('، ')})`,
        'live_google_sheets'
      );
      store.snapshotHistory = built.nextHistory;
      store.payload = built.payload;
      res.json(store.payload);
    } catch (err: unknown) {
      if (err instanceof GoogleApiError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      const msg = err instanceof Error ? err.message : 'خطا در اتصال به Google Sheets';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/sources/upload', (req, res) => {
    try {
      const { sourceId, sourceLabel, fileName, fileType, contentBase64, rawText } = req.body as {
        sourceId: SourceId;
        sourceLabel?: string;
        fileName: string;
        fileType: 'csv' | 'xlsx';
        contentBase64?: string;
        rawText?: string;
      };

      if (!sourceId || !fileName) {
        res.status(400).json({ error: 'شناسه منبع و نام فایل الزامی است.' });
        return;
      }

      const retrievedAt = new Date().toISOString();
      const newTabs: RawSheetInput[] = [];

      if (fileType === 'xlsx' && contentBase64) {
        const buf = Buffer.from(contentBase64, 'base64');
        const wb = XLSX.read(buf, { type: 'buffer', cellDates: false });
        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
            header: 1,
            raw: false,
            defval: '',
          });
          if (rows.length > 0) {
            newTabs.push({
              sourceId,
              sourceLabel: sourceLabel || `${sourceId} (${fileName})`,
              spreadsheetName: fileName,
              sourceUrl: `upload://${fileName}`,
              tabName: sheetName,
              sheetId: sheetName,
              dataOrigin: 'uploaded_file',
              retrievedAt,
              rows: rows.map((r) => r.map((c) => String(c ?? ''))),
            });
          }
        }
      } else if (rawText) {
        newTabs.push(
          parseCsvSource(rawText, {
            sourceId,
            sourceLabel: sourceLabel || `${sourceId} (${fileName})`,
            spreadsheetName: fileName,
            sourceUrl: `upload://${fileName}`,
            tabName: fileName,
            sheetId: 'upload-0',
            dataOrigin: 'uploaded_file',
            retrievedAt,
          })
        );
      } else {
        res.status(400).json({ error: 'محتوای فایل معتبر ارسال نشده است.' });
        return;
      }

      store.rawInputs = [
        ...store.rawInputs.filter((x) => x.sourceId !== sourceId),
        ...newTabs,
      ];
      const built = buildPayload(
        store.rawInputs,
        store.market,
        store.mappingConfig,
        store.snapshotHistory,
        store.sheetUrls,
        `بارگذاری فایل ${fileName} (${sourceId})`,
        'uploaded_file'
      );
      store.snapshotHistory = built.nextHistory;
      store.payload = built.payload;
      res.json(store.payload);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'خطا در پردازش فایل آپلودشده',
      });
    }
  });

  app.post('/api/market/upload', (req, res) => {
    try {
      const { rawText, fileName } = req.body as { rawText: string; fileName?: string };
      if (!rawText || !rawText.trim()) {
        res.status(400).json({ error: 'متن یا بسته پژوهش بازار خالی است.' });
        return;
      }
      const parsed = parseMarketResearchBundleText(
        rawText,
        fileName || 'بسته پژوهش بازار آپلودشده'
      );
      if (parsed.indicators.length === 0 && parsed.opportunities.length === 0) {
        res.status(400).json({
          error:
            'ساختار جداول بخش ۱۶ (market_indicators.csv / market_opportunities.csv) در فایل یافت نشد.',
        });
        return;
      }
      store.market = parsed;
      const built = buildPayload(
        store.rawInputs,
        store.market,
        store.mappingConfig,
        store.snapshotHistory,
        store.sheetUrls,
        `به‌روزرسانی پژوهش بازار (${fileName || 'آپلود دستی'})`,
        store.payload.activeSnapshot.dataOrigin
      );
      store.snapshotHistory = built.nextHistory;
      store.payload = built.payload;
      res.json(store.payload);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'خطا در پردازش پژوهش بازار',
      });
    }
  });

  app.post('/api/mapping/update', (req, res) => {
    try {
      const updated = req.body as SchemaMappingConfig;
      if (!updated?.statusMappings || !updated?.serviceMappings) {
        res.status(400).json({ error: 'تنظیمات نگاشت نامعتبر است.' });
        return;
      }
      store.mappingConfig = updated;
      const built = buildPayload(
        store.rawInputs,
        store.market,
        store.mappingConfig,
        store.snapshotHistory,
        store.sheetUrls,
        'بازنگری و اعمال نگاشت وضعیت/سرویس',
        store.payload.activeSnapshot.dataOrigin
      );
      store.snapshotHistory = built.nextHistory;
      store.payload = built.payload;
      res.json(store.payload);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'خطا در اعمال نگاشت',
      });
    }
  });

  app.post('/api/sources/clear', (req, res) => {
    const mode = req.body?.mode === 'empty' ? 'empty' : 'reset_snapshot';
    if (mode === 'empty') {
      store.rawInputs = [];
      store.sheetUrls = { crm1: '', crm2: '', crm3: '' };
      const built = buildPayload(
        [],
        store.market,
        store.mappingConfig,
        store.snapshotHistory,
        store.sheetUrls,
        'پاک‌سازی داده‌های CRM از حافظه',
        'snapshot'
      );
      store.snapshotHistory = built.nextHistory;
      store.payload = built.payload;
    } else {
      store = createInitialStore();
    }
    res.json(store.payload);
  });

  app.get('/api/leads-marketing/preview', (req, res) => {
    const requireEmail = req.query.requireEmail !== 'false';
    const deduplicate = req.query.deduplicate !== 'false';
    const excludeDisqualified = req.query.excludeDisqualified === 'true';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const limit = Math.min(Math.max(Number(req.query.limit) || 1200, 1), 3000);

    const { leads, stats } = extractMarketingLeads(store.rawInputs, {
      requireEmail,
      deduplicate,
      excludeDisqualified,
    });

    const filtered = q
      ? leads.filter((l) => {
          const serviceText = l.canonicalServices.map((s) => SERVICE_LABELS_FA[s] ?? s).join(' ');
          const stageText = STAGE_LABELS_FA[l.latestStage] ?? l.latestStage;
          return (
            l.email.toLowerCase().includes(q) ||
            l.phone.toLowerCase().includes(q) ||
            l.name.toLowerCase().includes(q) ||
            l.sources.join(' ').toLowerCase().includes(q) ||
            serviceText.toLowerCase().includes(q) ||
            stageText.toLowerCase().includes(q)
          );
        })
      : leads;

    res.json({
      hasData: store.rawInputs.length > 0,
      stats,
      totalFiltered: filtered.length,
      rows: filtered.slice(0, limit).map((l) => ({
        email: l.email,
        phone: l.phone,
        name: l.name,
        sources: l.sources,
        servicesFa: l.canonicalServices.map((s) => SERVICE_LABELS_FA[s] ?? s),
        latestStageFa: STAGE_LABELS_FA[l.latestStage] ?? l.latestStage,
        submissionCount: l.submissionCount,
        isDisqualifiedOrCanceled: l.isDisqualifiedOrCanceled,
      })),
    });
  });

  app.get('/api/leads-marketing/export', (req, res) => {
    const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
    const requireEmail = req.query.requireEmail !== 'false';
    const deduplicate = req.query.deduplicate !== 'false';
    const excludeDisqualified = req.query.excludeDisqualified === 'true';
    const includeSegments = req.query.includeSegments === 'true';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const { leads } = extractMarketingLeads(store.rawInputs, {
      requireEmail,
      deduplicate,
      excludeDisqualified,
    });

    const filtered = q
      ? leads.filter((l) => {
          const serviceText = l.canonicalServices.map((s) => SERVICE_LABELS_FA[s] ?? s).join(' ');
          const stageText = STAGE_LABELS_FA[l.latestStage] ?? l.latestStage;
          return (
            l.email.toLowerCase().includes(q) ||
            l.phone.toLowerCase().includes(q) ||
            l.name.toLowerCase().includes(q) ||
            l.sources.join(' ').toLowerCase().includes(q) ||
            serviceText.toLowerCase().includes(q) ||
            stageText.toLowerCase().includes(q)
          );
        })
      : leads;

    const dateStamp = new Date().toISOString().slice(0, 10);
    if (format === 'csv') {
      const csv = leadsToCsv(filtered, includeSegments);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="goalearn-email-marketing-leads-${dateStamp}.csv"`
      );
      res.send(csv);
      return;
    }

    const xlsxBuf = leadsToXlsxBuffer(filtered, includeSegments);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="goalearn-email-marketing-leads-${dateStamp}.xlsx"`
    );
    res.send(xlsxBuf);
  });

  // --- International Content Intelligence (Non-Iran / goalearnint.com) ---
  app.get('/api/content-intelligence/international', (req, res) => {
    const scope = parseContentScope(req.query.scope);
    const persona = parseOptionalPersona(req.query.persona);
    const pack = buildIntlContentIntelligencePack(store.payload.records, scope, persona);
    res.json(pack);
  });

  app.get('/api/content-intelligence/international/export', (req, res) => {
    const scope = parseContentScope(req.query.scope);
    const persona = parseOptionalPersona(req.query.persona);
    const rawFormat = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'xlsx';
    const pack = buildIntlContentIntelligencePack(store.payload.records, scope, persona);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (rawFormat === 'md' || rawFormat === 'markdown' || rawFormat === 'txt') {
      const md = intlContentPackToMarkdown(pack);
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="goalearnint-content-intelligence-${dateStamp}.md"`
      );
      res.send(md);
      return;
    }

    if (rawFormat === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="goalearnint-content-intelligence-${dateStamp}.json"`
      );
      res.send(JSON.stringify(pack, null, 2));
      return;
    }

    if (rawFormat === 'csv') {
      const csv = intlContentPackToCsv(pack);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="goalearnint-content-intelligence-${dateStamp}.csv"`
      );
      res.send(csv);
      return;
    }

    const xlsxBuf = intlContentPackToXlsxBuffer(pack);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="goalearnint-content-intelligence-${dateStamp}.xlsx"`
    );
    res.send(xlsxBuf);
  });

  app.get('/api/content-intelligence/api-key/status', (_req, res) => {
    const envConfigured = Boolean((process.env.CONTENT_INTEL_API_KEY || '').trim());
    res.json({
      envConfigured,
      runtimeKeyActive: Boolean(runtimeContentApiKey),
      runtimeKeySuffix: runtimeContentApiKey?.suffix ?? null,
      runtimeKeyCreatedAt: runtimeContentApiKey?.createdAt ?? null,
      endpointPath: '/api/v1/content-intelligence/international',
    });
  });

  app.post('/api/content-intelligence/api-key/issue', (req, res) => {
    if (req.headers['x-requested-with'] !== 'goalearn-dashboard') {
      res.status(403).json({ error: 'درخواست نامعتبر است.' });
      return;
    }
    const rawKey = `gei_live_${crypto.randomBytes(24).toString('base64url')}`;
    const createdAt = new Date().toISOString();
    runtimeContentApiKey = {
      hashHex: sha256Hex(rawKey),
      suffix: rawKey.slice(-6),
      createdAt,
    };
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      apiKey: rawKey,
      suffix: runtimeContentApiKey.suffix,
      createdAt,
      noteFa:
        'این کلید فقط همین یک بار نمایش داده می‌شود و روی سرور صرفاً هش امن آن نگهداری می‌شود. برای کلید دائمی پس از ری‌استارت، متغیر CONTENT_INTEL_API_KEY را در تنظیمات Secrets ثبت کنید.',
    });
  });

  app.post('/api/content-intelligence/api-key/revoke', (req, res) => {
    if (req.headers['x-requested-with'] !== 'goalearn-dashboard') {
      res.status(403).json({ error: 'درخواست نامعتبر است.' });
      return;
    }
    runtimeContentApiKey = null;
    res.json({ revoked: true });
  });

  // External API-key-authenticated endpoint for Antigravity / external content tools (strictly PII-free)
  app.get('/api/v1/content-intelligence/international', (req, res) => {
    const envKey = (process.env.CONTENT_INTEL_API_KEY || '').trim();
    if (!envKey && !runtimeContentApiKey) {
      res.status(503).json({
        error:
          'API key is not active yet. Set CONTENT_INTEL_API_KEY in server Secrets or issue a runtime key from the International Content Intelligence page.',
      });
      return;
    }

    const supplied = extractRequestApiKey(req);
    if (!supplied) {
      res.status(401).json({
        error: 'Missing API key. Pass header "X-API-Key: <key>" or "Authorization: Bearer <key>".',
      });
      return;
    }

    const envMatches = envKey ? constantTimeHashMatch(supplied, sha256Hex(envKey)) : false;
    const runtimeMatches = runtimeContentApiKey
      ? constantTimeHashMatch(supplied, runtimeContentApiKey.hashHex)
      : false;

    if (!envMatches && !runtimeMatches) {
      res.status(401).json({ error: 'Invalid API key.' });
      return;
    }

    const scope = parseContentScope(req.query.scope);
    const persona = parseOptionalPersona(req.query.persona);
    const rawFormat = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';
    const pack = buildIntlContentIntelligencePack(store.payload.records, scope, persona);

    res.setHeader('Cache-Control', 'private, no-store');
    if (rawFormat === 'md' || rawFormat === 'markdown' || rawFormat === 'txt') {
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.send(intlContentPackToMarkdown(pack));
      return;
    }
    if (rawFormat === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.send(intlContentPackToCsv(pack));
      return;
    }
    res.json(pack);
  });

  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            'کلید GEMINI_API_KEY در تنظیمات سرور (Secrets) پیکربندی نشده است. پس از افزودن کلید در پنل Secrets، دستیار هوشمند فعال می‌شود.',
        });
        return;
      }

      const { question, filters } = req.body as {
        question: string;
        filters?: GlobalFilters;
      };
      if (!question || !question.trim()) {
        res.status(400).json({ error: 'متن پرسش نمی‌تواند خالی باشد.' });
        return;
      }

      const activeFilters = filters ?? DEFAULT_FILTERS;
      const filteredRecords = applyGlobalFilters(store.payload.records, activeFilters);
      const kpis = computeKpis(filteredRecords);
      const periods = computePeriodBreakdown(filteredRecords);
      const needs = computeNeedsMatrix(filteredRecords).slice(0, 8);
      const personas = computePersonaClusters(filteredRecords);
      const tracks = buildTrackComparison(filteredRecords, store.payload.market);

      // Strictly anonymized summary context — zero PII (no emails, phones, or names)
      const sampleQuotes = filteredRecords
        .filter((r) => r.customerStatements.length > 0)
        .slice(0, 12)
        .map((r) => ({
          recordId: r.recordId,
          personKey: r.personKey,
          periodId: r.periodId,
          service: SERVICE_LABELS_FA[r.canonicalService],
          stage: r.canonicalStage,
          paymentStatus: r.paymentStatus,
          customerExcerpt: r.customerStatements.map((s) => `${s.field}: ${s.text.slice(0, 110)}`).join(' | '),
          internalTeamExcerpt: r.internalNotes.map((n) => `${n.field}: ${n.text.slice(0, 90)}`).join(' | '),
        }));

      const groundedContext = {
        activeFilters,
        kpis,
        periods,
        topNeeds: needs.map((n) => ({
          need: n.need,
          count: n.count,
          paidOrInstallment: n.paidOrInstallment,
          notFitCount: n.notFitCount,
        })),
        personas: personas.map((p) => ({
          title: p.definition.titleFa,
          count: p.recordCount,
          paidOrInstallment: p.paidOrInstallment,
          notFitCount: p.notFitCount,
        })),
        tracks,
        anonymizedEvidenceSamples: sampleQuotes,
        marketIndicators: store.payload.market.indicators,
        marketOpportunities: store.payload.market.opportunities,
        competitors: store.payload.market.competitors.map((c) => ({
          id: c.competitor_id,
          provider: c.provider,
          offering: c.offering_name,
          price: c.advertised_price,
          installment: c.installment,
        })),
        externalCustomerQuotes: store.payload.market.customerLanguage,
        limitations: store.payload.market.bundleJson.data_limitations ?? [],
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = [
        'شما تحلیلگر ارشد تصمیم‌سازی استراتژیک برای مدیرعامل و تیم مارکتینگ GoalEarn هستید.',
        'پاسخ خود را به زبان فارسی دقیق، ساختاری و اجرایی بنویسید.',
        'قوانین سختگیرانه امانت‌داری داده:',
        '1. هیچ عددی را جعل نکنید. فقط از آمار موجود در کانتکست JSON زیر استفاده کنید.',
        '2. چهار لایه شواهد را در پاسخ خود به صورت شفاف از هم تفکیک کنید:',
        '   - [شواهد داخلی CRM] (فرم‌ها و اظهارات مشتریان)',
        '   - [یادداشت/کامنت داخلی تیم گل‌ارن] (یادداشت مشاوران)',
        '   - [شواهد بیرونی بازار ایران] (شاخص‌های IND_xxx و رقبای COMP_xxx)',
        '   - [استنتاج تحلیلی] (جمع‌بندی منطقی)',
        '3. به شناسه‌های مستند (مثل recordId، IND_001، COMP_005، OPP_001) ارجاع دهید.',
        '4. اگر داده‌ای برای پاسخ قطعی وجود ندارد (مثلاً مبلغ پرداخت در بسیاری از ردیف‌ها ثبت نشده)، صراحتاً عدم قطعیت و محدودیت را بیان کنید.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `پرسش کاربر:\n${question}\n\nداده‌های تجمیع‌شده بدون اطلاعات هویتی (PII-Free Context):\n${JSON.stringify(groundedContext)}`,
        config: {
          systemInstruction,
        },
      });

      res.json({
        answer: response.text ?? 'پاسخی از مدل دریافت نشد.',
        model: 'gemini-4-hydrogen',
        recordsAnalyzed: filteredRecords.length,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطا در ارتباط با سرویس Gemini';
      res.status(502).json({ error: msg });
    }
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GoalEarn Intelligence Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
