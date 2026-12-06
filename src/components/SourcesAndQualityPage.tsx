import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  RefreshCw,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  LogOut,
  MessageSquare,
  FolderSearch,
} from 'lucide-react';
import {
  CanonicalService,
  CanonicalStage,
  DashboardPayload,
  PaymentStatus,
  SchemaMappingConfig,
  SourceId,
} from '../lib/analytics/types';
import {
  PAYMENT_LABELS_FA,
  SERVICE_LABELS_FA,
  STAGE_LABELS_FA,
} from '../lib/analytics/metricsEngine';

interface DriveSheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

interface SourcesAndQualityPageProps {
  payload: DashboardPayload;
  googleUser: User | null;
  hasAccessToken: boolean;
  sheetUrls: { crm1: string; crm2: string; crm3: string };
  onChangeSheetUrls: (next: { crm1: string; crm2: string; crm3: string }) => void;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onListDriveSheets: () => Promise<DriveSheetFile[]>;
  onSyncGoogleSheets: (urls: { crm1: string; crm2: string; crm3: string }) => Promise<void>;
  onUploadCrmFile: (
    sourceId: SourceId,
    file: File
  ) => Promise<void>;
  onUploadMarketFile: (file: File) => Promise<void>;
  onUpdateMapping: (mapping: SchemaMappingConfig) => Promise<void>;
  onClearData: (mode: 'empty' | 'reset_snapshot') => Promise<void>;
}

export const SourcesAndQualityPage: React.FC<SourcesAndQualityPageProps> = ({
  payload,
  googleUser,
  hasAccessToken,
  sheetUrls,
  onChangeSheetUrls,
  onGoogleSignIn,
  onGoogleSignOut,
  onListDriveSheets,
  onSyncGoogleSheets,
  onUploadCrmFile,
  onUploadMarketFile,
  onUpdateMapping,
  onClearData,
}) => {
  const [uploadTarget, setUploadTarget] = useState<SourceId>('CRM_1_NEW');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveSheetFile[] | null>(null);

  const [mappingDraft, setMappingDraft] = useState<SchemaMappingConfig>(payload.mappingConfig);

  useEffect(() => {
    setMappingDraft(payload.mappingConfig);
  }, [payload.mappingConfig]);

  const crm1Url = sheetUrls.crm1;
  const crm2Url = sheetUrls.crm2;
  const crm3Url = sheetUrls.crm3;

  const setCrm1Url = (val: string) => onChangeSheetUrls({ ...sheetUrls, crm1: val });
  const setCrm2Url = (val: string) => onChangeSheetUrls({ ...sheetUrls, crm2: val });
  const setCrm3Url = (val: string) => onChangeSheetUrls({ ...sheetUrls, crm3: val });

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setBusyAction(label);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'ok', msg: `${label} با موفقیت انجام شد.` });
    } catch (e: unknown) {
      setFeedback({
        type: 'err',
        msg: e instanceof Error ? e.message : `خطا در ${label}`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  // Discover distinct raw statuses present in current dataset for mapping review
  const rawStatusCounts = new Map<string, number>();
  for (const r of payload.records) {
    const k = r.rawStatus.trim().toLowerCase();
    rawStatusCounts.set(k, (rawStatusCounts.get(k) ?? 0) + 1);
  }
  const topRawStatuses = [...rawStatusCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">
          فهرست منابع، اتصال Google Sheets، ممیزی کامنت‌ها و کیفیت داده
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          دسترسی فقط‌خواندنی (Read-Only) از طریق OAuth کاربر برای دریافت مقادیر، یادداشت سلول‌ها (Notes) و رشته‌کامنت‌ها (Comments & Replies)، بدون هیچ تغییری در شیت‌های اصلی.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Google Workspace OAuth + Live 3-Sheet Sync */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              اتصال مستقیم و فقط‌خواندنی به ۳ Google Sheet (شامل Comments API)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              پس از ورود با حساب گوگل مجاز، لینک هر ۳ شیت را وارد کنید تا تمام تب‌ها، یادداشت‌های سلولی و کامنت‌ها واکشی شوند.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {hasAccessToken && googleUser ? (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-emerald-700 font-medium">
                  متصل: {googleUser.displayName || googleUser.email}
                </span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runAction('دریافت فهرست شیت‌های Google Drive', async () => {
                      const files = await onListDriveSheets();
                      setDriveFiles(files);
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0"
                >
                  <FolderSearch className="h-3.5 w-3.5" />
                  انتخاب شیت‌ها از Drive
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runAction('خروج از حساب گوگل', async () => {
                      await onGoogleSignOut();
                      setDriveFiles(null);
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  خروج
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {googleUser && (
                  <span className="text-[11px] text-amber-800">
                    نشست {googleUser.email} نیاز به تایید مجدد دسترسی Sheets دارد
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    runAction('احراز هویت Google Workspace', async () => {
                      await onGoogleSignIn();
                      try {
                        const files = await onListDriveSheets();
                        setDriveFiles(files);
                      } catch {
                        // Drive listing is optional convenience; manual URL entry still works
                      }
                    })
                  }
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 shadow-xs hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>Sign in with Google</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {driveFiles !== null && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">
                فایل‌های Google Sheets یافت‌شده در Drive شما ({driveFiles.length} مورد):
              </span>
              <button
                type="button"
                onClick={() => setDriveFiles(null)}
                className="text-[11px] text-slate-500 hover:text-slate-800"
              >
                بستن فهرست
              </button>
            </div>
            {driveFiles.length === 0 ? (
              <p className="text-slate-500">هیچ فایل Google Sheet در حساب متصل یافت نشد. لینک شیت را مستقیماً در کادرهای زیر وارد کنید.</p>
            ) : (
              <div className="max-h-44 overflow-y-auto divide-y divide-slate-200/70 bg-white rounded-md border border-slate-200">
                {driveFiles.map((f) => {
                  const targetUrl = f.webViewLink || `https://docs.google.com/spreadsheets/d/${f.id}/edit`;
                  return (
                    <div key={f.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{f.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">{f.id}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setCrm1Url(targetUrl)}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                        >
                          تنظیم به عنوان CRM 1
                        </button>
                        <button
                          type="button"
                          onClick={() => setCrm2Url(targetUrl)}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                        >
                          CRM 2
                        </button>
                        <button
                          type="button"
                          onClick={() => setCrm3Url(targetUrl)}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                        >
                          CRM 3
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label htmlFor="url-crm1" className="block text-xs font-medium text-slate-700 mb-1">
              CRM Source 1 (لینک شیت جدید / سال اخیر)
            </label>
            <input
              id="url-crm1"
              type="url"
              dir="ltr"
              value={crm1Url}
              onChange={(e) => setCrm1Url(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="url-crm2" className="block text-xs font-medium text-slate-700 mb-1">
              CRM Source 2 (لینک شیت ۲ سال اخیر)
            </label>
            <input
              id="url-crm2"
              type="url"
              dir="ltr"
              value={crm2Url}
              onChange={(e) => setCrm2Url(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="url-crm3" className="block text-xs font-medium text-slate-700 mb-1">
              CRM Source 3 (لینک شیت ۲ تا ۴ سال پیش)
            </label>
            <input
              id="url-crm3"
              type="url"
              dir="ltr"
              value={crm3Url}
              onChange={(e) => setCrm3Url(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasAccessToken || busyAction !== null}
              onClick={() => {
                if (!crm1Url.trim() && !crm2Url.trim() && !crm3Url.trim()) {
                  setFeedback({
                    type: 'err',
                    msg: 'حداقل یک لینک Google Sheet در کادرهای بالا وارد کنید یا از دکمه «انتخاب شیت‌ها از Drive» استفاده کنید.',
                  });
                  return;
                }
                runAction('همگام‌سازی زنده Google Sheets', () =>
                  onSyncGoogleSheets({ crm1: crm1Url, crm2: crm2Url, crm3: crm3Url })
                );
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'همگام‌سازی زنده Google Sheets' ? 'animate-spin' : ''}`} />
              واکشی زنده تب‌ها و کامنت‌ها
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('بازگردانی اسنپ‌شات پیش‌فرض', () => onClearData('reset_snapshot'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              بازنشانی به اسنپ‌شات پایه
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('پاک‌سازی کش داده‌های CRM', () => onClearData('empty'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              پاک‌سازی کامل کش داده‌ها
            </button>
          </div>
          {!hasAccessToken && (
            <span className="text-[11px] text-slate-500">
              برای فعال‌سازی دکمه واکشی زنده، ابتدا با حساب گوگل وارد شوید.
            </span>
          )}
        </div>
      </section>

      {/* Manual Snapshot Upload (CSV / XLSX + Market Research) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          بارگذاری جایگزین فایل CSV / XLSX و بسته پژوهش بازار
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs pt-2 border-t border-slate-100">
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-800">آپلود اسنپ‌شات CRM (CSV یا Excel XLSX)</div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="upload-target-crm" className="sr-only">
                انتخاب پایگاه CRM مقصد
              </label>
              <select
                id="upload-target-crm"
                value={uploadTarget}
                onChange={(e) => setUploadTarget(e.target.value as SourceId)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="CRM_1_NEW">CRM_1_NEW (جدید)</option>
                <option value="CRM_2_MID">CRM_2_MID (۲ سال اخیر)</option>
                <option value="CRM_3_OLD">CRM_3_OLD (۲ تا ۴ سال پیش)</option>
              </select>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="h-3.5 w-3.5" />
                <span>انتخاب فایل CSV/XLSX</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      runAction(`آپلود ${f.name}`, () => onUploadCrmFile(uploadTarget, f));
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="font-semibold text-slate-800">
              به‌روزرسانی فایل گزارش پژوهش بازار ایران (شامل بخش ۱۶)
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="h-3.5 w-3.5" />
              <span>آپلود فایل TXT / MD پژوهش بازار</span>
              <input
                type="file"
                accept=".txt,.md"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    runAction(`به‌روزرسانی پژوهش بازار (${f.name})`, () => onUploadMarketFile(f));
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>
        </div>
      </section>

      {/* Source Inventory Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          جدول فهرست کشف منابع (Source Inventory)
        </h2>
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 px-2 font-medium">Source ID</th>
              <th className="py-2 px-2 font-medium">نام فایل / شیت</th>
              <th className="py-2 px-2 font-medium">تب / Sheet ID</th>
              <th className="py-2 px-2 font-medium">ردیف‌ها</th>
              <th className="py-2 px-2 font-medium">پوشش تاریخی</th>
              <th className="py-2 px-2 font-medium">کامنت / یادداشت</th>
              <th className="py-2 px-2 font-medium">وضعیت دسترسی</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payload.inventory.map((item, idx) => (
              <tr key={`${item.sourceId}-${item.sheetId}-${idx}`} className="align-top">
                <td className="py-2.5 px-2 font-mono font-semibold text-slate-900">{item.sourceId}</td>
                <td className="py-2.5 px-2">
                  <div className="font-medium text-slate-900">{item.spreadsheetName}</div>
                  <div className="text-[11px] text-slate-500">{item.schemaNotes}</div>
                </td>
                <td className="py-2.5 px-2 font-mono text-slate-700">
                  {item.tabName} ({item.sheetId})
                </td>
                <td className="py-2.5 px-2 font-mono tabular-nums text-slate-800">
                  {item.approxRows.toLocaleString('fa-IR')}
                </td>
                <td className="py-2.5 px-2 tabular-nums text-slate-700 whitespace-nowrap">
                  {item.dateCoverage}
                </td>
                <td className="py-2.5 px-2 tabular-nums text-slate-700 whitespace-nowrap">
                  {item.commentsCount} کامنت · {item.notesCount} یادداشت
                </td>
                <td className="py-2.5 px-2 text-slate-700">
                  {item.accessStatus === 'partial_no_comments'
                    ? `همگام‌سازی جزئی (بدون کامنت: ${item.errorMessage || 'محدودیت Drive'})`
                    : item.dataOrigin === 'live_google_sheets'
                    ? 'همگام‌سازی زنده Google Sheets'
                    : item.dataOrigin === 'uploaded_file'
                    ? 'فایل آپلودشده'
                    : 'اسنپ‌شات محلی (بدون کامنت‌های Drive)'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Data Validation Report & Unlinked Comments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">گزارش اعتبارسنجی داده‌ها (Data Validation)</h2>
          <dl className="grid grid-cols-2 gap-3 text-xs tabular-nums">
            <div className="border-b border-slate-100 pb-2">
              <dt className="text-slate-500">ردیف‌های با تاریخ معتبر</dt>
              <dd className="font-bold text-slate-900 mt-0.5">{payload.validation.validDatedRows.toLocaleString('fa-IR')}</dd>
            </div>
            <div className="border-b border-slate-100 pb-2">
              <dt className="text-slate-500">فاقد تاریخ / نامعتبر</dt>
              <dd className="font-bold text-amber-700 mt-0.5">
                {payload.validation.missingDateRows.toLocaleString('fa-IR')} خالی / {payload.validation.invalidDateRows.toLocaleString('fa-IR')} نامعتبر
              </dd>
            </div>
            <div className="border-b border-slate-100 pb-2">
              <dt className="text-slate-500">رکوردهای بدون فیلد مالی</dt>
              <dd className="font-bold text-slate-900 mt-0.5">{payload.validation.blankPaymentRows.toLocaleString('fa-IR')}</dd>
            </div>
            <div className="border-b border-slate-100 pb-2">
              <dt className="text-slate-500">تاریخ‌های استنباطی / مبهم (نیازمند تایید Locale)</dt>
              <dd className="font-bold text-amber-700 mt-0.5">
                {(payload.validation.inferredFormatDates ?? 0).toLocaleString('fa-IR')} استنباطی / {(payload.validation.ambiguousDates ?? 0).toLocaleString('fa-IR')} مبهم
              </dd>
            </div>
            <div className="border-b border-slate-100 pb-2">
              <dt className="text-slate-500">تطابق با اطمینان پایین (فقط نام)</dt>
              <dd className="font-bold text-amber-700 mt-0.5">{payload.validation.lowConfidenceMatches.toLocaleString('fa-IR')}</dd>
            </div>
          </dl>
          <ul className="space-y-1.5 text-xs text-amber-900 bg-amber-50/70 border border-amber-200 rounded-lg p-3">
            {payload.validation.warnings.map((w, i) => (
              <li key={i}>• {w}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-blue-700" />
            ممیزی کامنت‌های متصل‌نشده (Unlinked Comments) و نسخه‌های اسنپ‌شات
          </h2>
          {payload.unlinkedComments.length === 0 ? (
            <p className="text-xs text-slate-500 border border-slate-200 rounded-lg p-3">
              کامنت متصل‌نشده‌ای (Unlinked) در اسنپ‌شات فعلی ثبت نشده است. با اتصال زنده به Google Sheets، کامنت‌هایی که به سلول مشخصی متصل نیستند در این بخش نمایش داده می‌شوند.
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {payload.unlinkedComments.map((c) => (
                <div key={c.commentId} className="rounded-lg border border-slate-200 p-2.5 text-xs">
                  <div className="text-slate-500">
                    {c.spreadsheetName} / {c.tabName} · نویسنده: {c.author}
                  </div>
                  <div className="mt-1 text-slate-900">{c.content}</div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-800 mb-2">تاریخچه نسخه‌های پردازش‌شده</div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
              {payload.snapshotHistory.map((v) => (
                <div key={v.versionId} className="flex items-center justify-between text-slate-600 tabular-nums">
                  <span className="truncate">{v.label}</span>
                  <span className="font-mono text-[11px] shrink-0">
                    {v.uniquePeople} یکتا · {v.createdAt.slice(11, 16)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Interactive Schema & Status Mapping Review */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              بازبینی نگاشت وضعیت‌ها (Status & Payment Mapping Review)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              در صورت تغییر معنای یک وضعیت در CRMهای تاریخی (مثلاً نحوه تفسیر Completed یا Pending)، نگاشت آن را اصلاح و اعمال کنید.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runAction('اعمال نگاشت جدید و بازسازی تحلیل', () => onUpdateMapping(mappingDraft))}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            ذخیره و بازمحاسبه کل داشبورد
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 px-2 font-medium">مقدار خام وضعیت در شیت</th>
                <th className="py-2 px-2 font-medium">تعداد</th>
                <th className="py-2 px-2 font-medium">مرحله استاندارد قیف</th>
                <th className="py-2 px-2 font-medium">تفسیر پرداخت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {topRawStatuses
                .filter(([raw]) => raw !== 'نامشخص')
                .map(([raw, count]) => {
                  const cur = mappingDraft.statusMappings[raw] ?? {
                    stage: 'unknown' as CanonicalStage,
                    payment: 'unknown' as PaymentStatus,
                  };
                  return (
                    <tr key={raw}>
                      <td className="py-2 px-2 font-mono text-slate-900">{raw}</td>
                      <td className="py-2 px-2 font-mono tabular-nums text-slate-600">{count}</td>
                      <td className="py-2 px-2">
                        <select
                          aria-label={`مرحله قیف برای ${raw}`}
                          value={cur.stage}
                          onChange={(e) =>
                            setMappingDraft({
                              ...mappingDraft,
                              statusMappings: {
                                ...mappingDraft.statusMappings,
                                [raw]: { ...cur, stage: e.target.value as CanonicalStage },
                              },
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                        >
                          {Object.entries(STAGE_LABELS_FA).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2">
                        <select
                          aria-label={`وضعیت پرداخت برای ${raw}`}
                          value={cur.payment}
                          onChange={(e) =>
                            setMappingDraft({
                              ...mappingDraft,
                              statusMappings: {
                                ...mappingDraft.statusMappings,
                                [raw]: { ...cur, payment: e.target.value as PaymentStatus },
                              },
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                        >
                          {Object.entries(PAYMENT_LABELS_FA).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
