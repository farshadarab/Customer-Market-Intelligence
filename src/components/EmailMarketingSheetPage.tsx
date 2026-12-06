import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Mail,
  Phone,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';

interface PreviewLeadRow {
  email: string;
  phone: string;
  name: string;
  sources: string[];
  servicesFa: string[];
  latestStageFa: string;
  submissionCount: number;
  isDisqualifiedOrCanceled: boolean;
}

interface PreviewStats {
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

interface PreviewResponse {
  hasData: boolean;
  stats: PreviewStats;
  totalFiltered: number;
  rows: PreviewLeadRow[];
}

interface EmailMarketingSheetPageProps {
  activeVersionId: string;
  onNavigateSources: () => void;
}

const PAGE_SIZE = 50;

export const EmailMarketingSheetPage: React.FC<EmailMarketingSheetPageProps> = ({
  activeVersionId,
  onNavigateSources,
}) => {
  const [requireEmail, setRequireEmail] = useState(true);
  const [deduplicate, setDeduplicate] = useState(true);
  const [excludeDisqualified, setExcludeDisqualified] = useState(false);
  const [includeSegments, setIncludeSegments] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageIndex, setPageIndex] = useState(0);

  const [data, setData] = useState<PreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<'xlsx' | 'csv' | null>(null);
  const [copiedTsv, setCopiedTsv] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      requireEmail: String(requireEmail),
      deduplicate: String(deduplicate),
      excludeDisqualified: String(excludeDisqualified),
      limit: '2500',
    });

    fetch(`/api/leads-marketing/preview?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (resp) => {
        if (!resp.ok) throw new Error('خطا در دریافت لیست لیدهای ایمیل مارکتینگ');
        return (await resp.json()) as PreviewResponse;
      })
      .then((json) => {
        if (active) {
          setData(json);
          setPageIndex(0);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active && !(err instanceof DOMException && err.name === 'AbortError')) {
          setError(err instanceof Error ? err.message : 'خطای نامشخص در بارگذاری لیست لیدها');
          setLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeVersionId, requireEmail, deduplicate, excludeDisqualified]);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.rows;
    return data.rows.filter(
      (r) =>
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.sources.join(' ').toLowerCase().includes(q) ||
        r.servicesFa.join(' ').toLowerCase().includes(q) ||
        r.latestStageFa.toLowerCase().includes(q)
    );
  }, [data, searchQuery]);

  useEffect(() => {
    setPageIndex(0);
  }, [searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const visibleRows = filteredRows.slice(
    safePageIndex * PAGE_SIZE,
    safePageIndex * PAGE_SIZE + PAGE_SIZE
  );

  const handleDownload = async (format: 'xlsx' | 'csv') => {
    setDownloadingFormat(format);
    setError(null);
    try {
      const params = new URLSearchParams({
        format,
        requireEmail: String(requireEmail),
        deduplicate: String(deduplicate),
        excludeDisqualified: String(excludeDisqualified),
        includeSegments: String(includeSegments),
      });
      if (searchQuery.trim()) {
        params.set('q', searchQuery.trim());
      }
      const resp = await fetch(`/api/leads-marketing/export?${params.toString()}`);
      if (!resp.ok) throw new Error('ایجاد فایل خروجی با خطا مواجه شد.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `goalearn-email-marketing-leads-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دانلود فایل');
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleCopyTsv = async () => {
    const cleanCell = (v: string) => (v || '').replace(/[\t\r\n]+/g, ' ').trim();
    const headers = includeSegments
      ? ['ایمیل', 'شماره تماس', 'نام', 'منبع CRM', 'سرویس‌های درخواستی', 'آخرین مرحله قیف', 'تعداد ثبت‌نام']
      : ['ایمیل', 'شماره تماس', 'نام'];
    const lines = [
      headers.join('\t'),
      ...filteredRows.map((r) => {
        const base = [cleanCell(r.email), cleanCell(r.phone), cleanCell(r.name)];
        if (!includeSegments) return base.join('\t');
        return [
          ...base,
          cleanCell(r.sources.join(' | ')),
          cleanCell(r.servicesFa.join(' | ')),
          cleanCell(r.latestStageFa),
          String(r.submissionCount),
        ].join('\t');
      }),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedTsv(true);
    setTimeout(() => setCopiedTsv(false), 3000);
  };

  const stats = data?.stats;

  return (
    <div className="space-y-6">
      {/* Header & Export CTA */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold">
            <Mail className="h-4 w-4 shrink-0" />
            <span>آماده‌سازی لیست مخاطبان برای کمپین‌های ایمیل مارکتینگ</span>
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            شیت ایمیل مارکتینگ همه لیدها (ایمیل، شماره تماس، نام)
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            تمامی ردیف‌های CRM 1، CRM 2 و CRM 3 (شامل ردیف‌های ستون‌جابه‌جاشده و ستون‌های ایمیل ثانویه) اسکن،
            نرمال‌سازی و پاک‌سازی شده‌اند. خروجی پیش‌فرض دقیقاً دارای سه ستون{' '}
            <strong className="text-slate-900">«ایمیل»</strong>،{' '}
            <strong className="text-slate-900">«شماره تماس»</strong> (با حفظ صفر اول به صورت متنی) و{' '}
            <strong className="text-slate-900">«نام»</strong> است.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-slate-100">
          <button
            type="button"
            disabled={loading || !filteredRows.length || downloadingFormat !== null}
            onClick={() => handleDownload('xlsx')}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {downloadingFormat === 'xlsx' ? 'در حال ساخت Excel...' : 'دانلود شیت Excel (.xlsx)'}
          </button>
          <button
            type="button"
            disabled={loading || !filteredRows.length || downloadingFormat !== null}
            onClick={() => handleDownload('csv')}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            {downloadingFormat === 'csv' ? 'در حال ساخت CSV...' : 'دانلود فایل CSV (UTF-8)'}
          </button>
          <button
            type="button"
            disabled={loading || !filteredRows.length}
            onClick={handleCopyTsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            {copiedTsv ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span className="text-emerald-700">کپی شد! قابل Paste در Google Sheets</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>کپی مستقیم برای Google Sheets</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        {data && !data.hasData && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <span>در حال حاضر هیچ فایل یا شیت CRM در حافظه بارگذاری نشده است.</span>
            <button
              type="button"
              onClick={onNavigateSources}
              className="rounded-lg bg-amber-900 px-3 py-1.5 font-medium text-white hover:bg-amber-800"
            >
              رفتن به منابع و اتصال شیت‌ها
            </button>
          </div>
        )}
      </section>

      {/* KPI Summary Cards */}
      {stats && (
        <section aria-label="خلاصه آماری شیت لیدها" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>تعداد ردیف در شیت خروجی</span>
              <Users className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums" data-testid="export-count">
              {filteredRows.length.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              اسکن‌شده از {stats.totalRawRowsScanned.toLocaleString('fa-IR')} ردیف خام ۳ CRM
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>لیدهای یکتای دارای ایمیل</span>
              <Mail className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {stats.uniqueEmailLeads.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              از {stats.rowsWithValidEmail.toLocaleString('fa-IR')} ردیف ایمیل‌دار پیش از یکتاسازی
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>پوشش شماره تماس در خروجی</span>
              <Phone className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {stats.withPhoneInExport.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {stats.uniquePhoneOnlyLeads.toLocaleString('fa-IR')} لید یکتا فقط تلفن (بدون ایمیل) دارند
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>پوشش نام معتبر در خروجی</span>
              <UserCheck className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {stats.withNameInExport.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              لیدهای رد/لغو شده در خروجی: {stats.disqualifiedInExport.toLocaleString('fa-IR')}
            </p>
          </div>
        </section>
      )}

      {/* Configuration & Search */}
      <section aria-label="تنظیمات ساخت شیت" className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="ms-scope" className="block text-[11px] font-medium text-slate-600 mb-1">
              دامنه لیدهای خروجی
            </label>
            <select
              id="ms-scope"
              value={requireEmail ? 'email_only' : 'all_contacts'}
              onChange={(e) => setRequireEmail(e.target.value === 'email_only')}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="email_only">فقط لیدهای دارای ایمیل (آماده ایمیل مارکتینگ)</option>
              <option value="all_contacts">همه لیدها (شامل لیدهای فقط‌تلفنی بدون ایمیل)</option>
            </select>
          </div>

          <div>
            <label htmlFor="ms-columns" className="block text-[11px] font-medium text-slate-600 mb-1">
              ستون‌های فایل خروجی
            </label>
            <select
              id="ms-columns"
              value={includeSegments ? 'segmented' : 'strict_3'}
              onChange={(e) => setIncludeSegments(e.target.value === 'segmented')}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="strict_3">فقط ۳ ستون: ایمیل، شماره تماس، نام</option>
              <option value="segmented">۳ ستون + منبع CRM، سرویس، مرحله قیف</option>
            </select>
          </div>

          <div className="flex flex-col justify-end gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={deduplicate}
                onChange={(e) => setDeduplicate(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>یکتاسازی لیدهای تکراری بین ۳ CRM</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={excludeDisqualified}
                onChange={(e) => setExcludeDisqualified(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>حذف لیدهای Not Fit / لغوشده</span>
            </label>
          </div>

          <div>
            <label htmlFor="ms-search" className="block text-[11px] font-medium text-slate-600 mb-1">
              جستجو و فیلتر پیش‌نمایش
            </label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="ms-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی ایمیل، شماره، نام، منبع یا سرویس..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pr-8 pl-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
          <span>
            ساختار خروجی فعال:{' '}
            <strong className="text-slate-800">
              {includeSegments
                ? 'ایمیل | شماره تماس | نام | منبع CRM | سرویس‌های درخواستی | آخرین مرحله قیف | تعداد ثبت‌نام'
                : 'ایمیل | شماره تماس | نام (دقیقاً ۳ ستون)'}
            </strong>
          </span>
          <span className="tabular-nums">
            نمایش صفحه {(safePageIndex + 1).toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')} (
            {filteredRows.length.toLocaleString('fa-IR')} ردیف)
          </span>
        </div>
      </section>

      {/* Live Preview Table */}
      <section aria-label="جدول پیش‌نمایش شیت لیدها" className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            در حال استخراج، نرمال‌سازی و یکتاسازی مخاطبان از ۳ منبع CRM...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            هیچ لیدی با فیلترهای انتخاب‌شده یافت نشد.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold w-14">
                      #
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      ایمیل
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      شماره تماس
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                      نام
                    </th>
                    {includeSegments && (
                      <>
                        <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                          منبع CRM
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                          سرویس‌های درخواستی
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                          آخرین مرحله قیف
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                          ثبت‌نام
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {visibleRows.map((row, idx) => {
                    const rowNum = safePageIndex * PAGE_SIZE + idx + 1;
                    return (
                      <tr key={`${row.email}-${row.phone}-${rowNum}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-400 tabular-nums">{rowNum}</td>
                        <td className="px-3 py-2 font-mono text-slate-900 text-left" dir="ltr">
                          {row.email || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-800 text-left" dir="ltr">
                          {row.phone || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-3 py-2 text-slate-900 font-medium">
                          {row.name || <span className="text-slate-300">—</span>}
                        </td>
                        {includeSegments && (
                          <>
                            <td className="px-3 py-2 text-slate-600 font-mono text-[11px]">
                              {row.sources.join(' | ')}
                            </td>
                            <td className="px-3 py-2 text-slate-700">{row.servicesFa.join(' | ')}</td>
                            <td className="px-3 py-2 text-slate-700">{row.latestStageFa}</td>
                            <td className="px-3 py-2 text-slate-600 tabular-nums">
                              {row.submissionCount.toLocaleString('fa-IR')}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <button
                  type="button"
                  disabled={safePageIndex === 0}
                  onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  صفحه قبل
                </button>
                <span className="text-slate-600 tabular-nums">
                  صفحه {(safePageIndex + 1).toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')}
                </span>
                <button
                  type="button"
                  disabled={safePageIndex >= totalPages - 1}
                  onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  صفحه بعد
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
