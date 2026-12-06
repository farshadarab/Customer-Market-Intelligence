import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Globe2,
  HelpCircle,
  KeyRound,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  IntlContentIntelligencePack,
  IntlContentScope,
} from '../lib/analytics/intlContentIntelligence';

interface ApiKeyStatus {
  envConfigured: boolean;
  runtimeKeyActive: boolean;
  runtimeKeySuffix: string | null;
  runtimeKeyCreatedAt: string | null;
  endpointPath: string;
}

interface IntlContentIntelPageProps {
  activeVersionId: string;
}

type ActiveTab = 'personas' | 'pains' | 'questions' | 'api';

export const IntlContentIntelPage: React.FC<IntlContentIntelPageProps> = ({
  activeVersionId,
}) => {
  const [scope, setScope] = useState<IntlContentScope>('strict_international');
  const [personaFilter, setPersonaFilter] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<ActiveTab>('personas');
  const [questionSearch, setQuestionSearch] = useState('');

  const [pack, setPack] = useState<IntlContentIntelligencePack | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // API key state (in-memory only, never localStorage)
  const [keyStatus, setKeyStatus] = useState<ApiKeyStatus | null>(null);
  const [issuedKeyOnce, setIssuedKeyOnce] = useState<string | null>(null);
  const [keyActionBusy, setKeyActionBusy] = useState(false);
  const [liveTestResult, setLiveTestResult] = useState<{
    ok: boolean;
    status: number;
    summary: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ scope });
    if (personaFilter !== 'ALL') params.set('persona', personaFilter);

    fetch(`/api/content-intelligence/international?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (resp) => {
        if (!resp.ok) throw new Error('دریافت بسته تحلیلی محتوای بین‌الملل ناموفق بود.');
        return (await resp.json()) as IntlContentIntelligencePack;
      })
      .then((json) => {
        if (active) {
          setPack(json);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active && !(err instanceof DOMException && err.name === 'AbortError')) {
          setError(err instanceof Error ? err.message : 'خطا در بارگذاری داده‌های محتوایی');
          setLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeVersionId, scope, personaFilter]);

  useEffect(() => {
    let active = true;
    fetch('/api/content-intelligence/api-key/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ApiKeyStatus | null) => {
        if (active && d) setKeyStatus(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredVerbatim = useMemo(() => {
    if (!pack) return [];
    const q = questionSearch.trim().toLowerCase();
    if (!q) return pack.verbatimQuestions;
    return pack.verbatimQuestions.filter(
      (v) =>
        v.text.toLowerCase().includes(q) ||
        v.personaTitleFa.toLowerCase().includes(q) ||
        v.serviceFa.toLowerCase().includes(q) ||
        v.recordId.toLowerCase().includes(q)
    );
  }, [pack, questionSearch]);

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2500);
  };

  const handleExport = async (format: 'xlsx' | 'md' | 'json' | 'csv') => {
    setDownloading(format);
    setError(null);
    try {
      const params = new URLSearchParams({ format, scope });
      if (personaFilter !== 'ALL') params.set('persona', personaFilter);
      const resp = await fetch(`/api/content-intelligence/international/export?${params.toString()}`);
      if (!resp.ok) throw new Error('ایجاد فایل خروجی با خطا مواجه شد.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `goalearnint-content-intelligence-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دانلود فایل');
    } finally {
      setDownloading(null);
    }
  };

  const handleCopyMarkdownBrief = async () => {
    setDownloading('copy_md');
    try {
      const params = new URLSearchParams({ format: 'md', scope });
      if (personaFilter !== 'ALL') params.set('persona', personaFilter);
      const resp = await fetch(`/api/content-intelligence/international/export?${params.toString()}`);
      if (!resp.ok) throw new Error('خطا در دریافت متن بریف');
      const md = await resp.text();
      await copyText('copy_md', md);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در کپی بریف');
    } finally {
      setDownloading(null);
    }
  };

  const handleIssueKey = async () => {
    setKeyActionBusy(true);
    setLiveTestResult(null);
    setError(null);
    try {
      const resp = await fetch('/api/content-intelligence/api-key/issue', {
        method: 'POST',
        headers: { 'X-Requested-With': 'goalearn-dashboard' },
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'خطا در صدور کلید API');
      setIssuedKeyOnce(json.apiKey);
      setKeyStatus((prev) => ({
        envConfigured: prev?.envConfigured ?? false,
        runtimeKeyActive: true,
        runtimeKeySuffix: json.suffix,
        runtimeKeyCreatedAt: json.createdAt,
        endpointPath: prev?.endpointPath ?? '/api/v1/content-intelligence/international',
      }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در صدور کلید');
    } finally {
      setKeyActionBusy(false);
    }
  };

  const handleRevokeKey = async () => {
    setKeyActionBusy(true);
    setLiveTestResult(null);
    try {
      const resp = await fetch('/api/content-intelligence/api-key/revoke', {
        method: 'POST',
        headers: { 'X-Requested-With': 'goalearn-dashboard' },
      });
      if (resp.ok) {
        setIssuedKeyOnce(null);
        setKeyStatus((prev) =>
          prev
            ? { ...prev, runtimeKeyActive: false, runtimeKeySuffix: null, runtimeKeyCreatedAt: null }
            : null
        );
      }
    } finally {
      setKeyActionBusy(false);
    }
  };

  const handleLiveApiTest = async () => {
    if (!issuedKeyOnce) return;
    setKeyActionBusy(true);
    setLiveTestResult(null);
    try {
      const resp = await fetch(
        `/api/v1/content-intelligence/international?format=json&scope=${scope}`,
        {
          headers: { 'X-API-Key': issuedKeyOnce },
        }
      );
      const data = await resp.json();
      if (resp.ok) {
        setLiveTestResult({
          ok: true,
          status: resp.status,
          summary: `اتصال موفق (HTTP 200) — ${data.meta?.analyzedRecords ?? 0} رکورد بین‌الملل، ${data.personas?.length ?? 0} پرسونا و ${data.painPoints?.length ?? 0} خوشه چالش دریافت شد.`,
        });
      } else {
        setLiveTestResult({
          ok: false,
          status: resp.status,
          summary: data.error || `خطای HTTP ${resp.status}`,
        });
      }
    } catch (err: unknown) {
      setLiveTestResult({
        ok: false,
        status: 0,
        summary: err instanceof Error ? err.message : 'خطا در تست زنده API',
      });
    } finally {
      setKeyActionBusy(false);
    }
  };

  const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://YOUR_APP_URL';
  const fullEndpointUrl = `${baseOrigin}/api/v1/content-intelligence/international?scope=${scope}&format=json`;
  const markdownEndpointUrl = `${baseOrigin}/api/v1/content-intelligence/international?scope=${scope}&format=markdown`;
  const snippetKeyDisplay = issuedKeyOnce ?? '<YOUR_CONTENT_INTEL_API_KEY>';

  const curlSnippet = `curl -sS "${fullEndpointUrl}" \\\n  -H "X-API-Key: ${snippetKeyDisplay}"`;
  const jsSnippet = `const res = await fetch("${fullEndpointUrl}", {\n  headers: { "X-API-Key": process.env.GOALEARN_CONTENT_API_KEY }\n});\nconst intel = await res.json();\n// intel.personas, intel.painPoints, intel.questionThemes, intel.contentPillars`;
  const mdFetchSnippet = `curl -sS "${markdownEndpointUrl}" \\\n  -H "X-API-Key: ${snippetKeyDisplay}" -o goalearnint-brief.md`;

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-blue-700 text-xs font-semibold">
            <Megaphone className="h-4 w-4 shrink-0" />
            <span>خروجی تحلیلی تولید محتوای سوشال مدیا و سایت — goalearnint.com (غیربازار ایران)</span>
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            هوشمندی محتوا، پرسوناها و چالش‌های مشتریان بین‌الملل
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            این ماژول تمامی داده‌های مشتریان را <strong className="text-slate-900">به جز بازار داخلی ایران</strong>{' '}
            فیلتر می‌کند و دسته‌بندی مشتریان، نیازها، دردها، اعتراضات، بانک سوالات واقعی و قلاب‌های محتوایی را به صورت کاملاً ناشناس (بدون PII) برای تیم محتوا و ابزارهای{' '}
            <strong className="text-slate-900">Antigravity</strong> آماده می‌سازد.
          </p>
        </div>

        {/* Scope & Export Controls */}
        <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="ci-scope" className="block text-[11px] font-medium text-slate-600 mb-1">
                دامنه مشتریان (بدون بازار داخلی ایران)
              </label>
              <select
                id="ci-scope"
                value={scope}
                onChange={(e) => {
                  setScope(e.target.value as IntlContentScope);
                  setPersonaFilter('ALL');
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="strict_international">
                  مشتریان مشخصاً بین‌الملل (جاب‌آفر، ریموت، تایید سابقه، B2B جهانی)
                </option>
                <option value="exclude_iran_domestic">
                  همه مشتریان به جز بازار داخلی ایران (شامل مشاوره عمومی و دانشجو)
                </option>
              </select>
            </div>

            {pack && (
              <div>
                <label htmlFor="ci-persona" className="block text-[11px] font-medium text-slate-600 mb-1">
                  فیلتر بر اساس پرسونا
                </label>
                <select
                  id="ci-persona"
                  value={personaFilter}
                  onChange={(e) => setPersonaFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="ALL">همه پرسوناهای بین‌الملل</option>
                  {pack.personas.map((p) => (
                    <option key={p.personaId} value={p.personaId}>
                      {p.titleFa} ({p.recordCount})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading || downloading !== null}
              onClick={() => handleExport('xlsx')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {downloading === 'xlsx' ? 'در حال ساخت...' : 'اکسل ۶ تبی برای Google Sheets (.xlsx)'}
            </button>
            <button
              type="button"
              disabled={loading || downloading !== null}
              onClick={() => handleExport('md')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <FileText className="h-4 w-4" />
              {downloading === 'md' ? 'در حال ساخت...' : 'فایل متنی تحلیلی (.md)'}
            </button>
            <button
              type="button"
              disabled={loading || downloading !== null}
              onClick={() => handleExport('json')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <FileJson className="h-4 w-4" />
              خروجی JSON
            </button>
            <button
              type="button"
              disabled={loading || downloading !== null}
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              CSV
            </button>
            <button
              type="button"
              disabled={loading || downloading !== null}
              onClick={handleCopyMarkdownBrief}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              {copiedId === 'copy_md' ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">بریف کپی شد</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>کپی کل بریف</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}
      </section>

      {/* KPI Row */}
      {pack && (
        <section aria-label="خلاصه آماری محتوای بین‌الملل" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>رکوردهای غیربازار ایران</span>
              <Globe2 className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums" data-testid="intl-analyzed-count">
              {pack.meta.analyzedRecords.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {pack.meta.uniquePeople.toLocaleString('fa-IR')} فرد یکتا ({pack.meta.recordsWithCleanCustomerText.toLocaleString('fa-IR')} رکورد با متن تمیز مشتری)
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>حذف‌شده (بازار داخلی ایران)</span>
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {pack.meta.excludedIranDomesticRecords.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              از کل {pack.meta.totalAllCrmRecords.toLocaleString('fa-IR')} رکورد CRM جدا و حذف شد
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>پرسونا و خوشه‌های درد</span>
              <Users className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {pack.personas.length.toLocaleString('fa-IR')} / {pack.painPoints.length.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {pack.personas.length.toLocaleString('fa-IR')} پرسونا و {pack.painPoints.length.toLocaleString('fa-IR')} محور چالش مشتری
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>سوالات و نقل‌قول واقعی</span>
              <HelpCircle className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {pack.verbatimQuestions.length.toLocaleString('fa-IR')}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              در {pack.questionThemes.length.toLocaleString('fa-IR')} خوشه FAQ استاندارد سایت و سوشال
            </p>
          </div>
        </section>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="بخش‌های بسته هوشمندی محتوا"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-2"
      >
        {(
          [
            { id: 'personas', label: '۱. دسته‌بندی مشتریان و پرسوناها', icon: Users },
            { id: 'pains', label: '۲. چالش‌ها، دردها و قلاب‌های محتوایی', icon: Sparkles },
            { id: 'questions', label: '۳. بانک سوالات، نیازها و مقاصد', icon: BookOpen },
            { id: 'api', label: '۴. اتصال API و کلید برای Antigravity', icon: KeyRound },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          در حال استخراج پرسوناها، چالش‌ها و بانک سوالات مشتریان بین‌الملل...
        </div>
      )}

      {/* TAB 1: Personas & Segments */}
      {!loading && pack && activeTab === 'personas' && (
        <section aria-label="پرسوناهای مشتریان بین‌الملل" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {pack.personas.map((p) => (
            <article
              key={p.personaId}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">{p.titleFa}</h2>
                    <p className="text-[11px] font-mono text-slate-500" dir="ltr">
                      {p.titleEn} · {p.personaId}
                    </p>
                  </div>
                  <div className="text-left tabular-nums">
                    <span className="inline-block rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                      {p.recordCount.toLocaleString('fa-IR')} رکورد ({p.sharePct}٪)
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{p.summaryFa}</p>

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] tabular-nums">
                  <div>
                    <span className="text-slate-500 block">افراد یکتا</span>
                    <strong className="text-slate-900">{p.uniquePeople.toLocaleString('fa-IR')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">جلسه / پروپوزال</span>
                    <strong className="text-slate-900">{p.proposalOrSession.toLocaleString('fa-IR')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Not Fit</span>
                    <strong className="text-slate-900">{p.notFitCount.toLocaleString('fa-IR')}</strong>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-900">اهداف و نیازهای کلیدی</h3>
                  <ul className="list-disc pr-4 space-y-1 text-xs text-slate-700">
                    {p.coreGoals.map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                </div>

                {p.topPainPoints.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-slate-900">چالش‌ها و دردهای اصلی (مبتنی بر CRM)</h3>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {p.topPainPoints.map((tp) => (
                        <li key={tp.painId} className="flex items-center justify-between gap-2">
                          <span>{tp.titleFa}</span>
                          <span className="font-mono text-[11px] text-slate-500 shrink-0 tabular-nums">
                            {tp.count.toLocaleString('fa-IR')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {p.objectionsAndFears.length > 0 && (
                  <div className="space-y-1">
                    <h3 className="text-xs font-semibold text-slate-900">موانع ذهنی و اعتراضات</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {p.objectionsAndFears.map((o) => (
                        <span
                          key={o.objection}
                          className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-900"
                        >
                          {o.objection} ({o.count.toLocaleString('fa-IR')})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3 space-y-1.5 text-xs">
                  <div className="font-semibold text-blue-900">زاویه پیام‌رسانی برای goalearnint.com</div>
                  <p className="text-slate-700 leading-relaxed">{p.messagingAngleFa}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800">قالب‌های سوشال مدیا</div>
                    <ul className="list-disc pr-4 space-y-0.5 text-slate-600">
                      {p.recommendedSocialFormats.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800">صفحات سایت و SEO</div>
                    <ul className="list-disc pr-4 space-y-0.5 text-slate-600">
                      {p.recommendedWebsiteAssets.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {p.sampleQuotes.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    نمونه صدای واقعی مشتری (ناشناس):
                  </div>
                  {p.sampleQuotes.map((q) => (
                    <blockquote
                      key={q.recordId}
                      className="rounded-md bg-slate-50 px-3 py-2 text-[11px] text-slate-700 leading-relaxed border-r-2 border-slate-300"
                    >
                      <span className="font-mono text-[10px] text-slate-400 ml-1.5">[{q.recordId}]</span>
                      «{q.quote}»
                    </blockquote>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {/* TAB 2: Pain Points & Content Pillars */}
      {!loading && pack && activeTab === 'pains' && (
        <div className="space-y-6">
          <section aria-label="ماتریس چالش‌ها و دردهای مشتریان" className="space-y-4">
            {pack.painPoints.map((pain) => (
              <article
                key={pain.painId}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-[11px] font-medium text-blue-700">{pain.categoryFa}</span>
                    <h2 className="text-sm font-bold text-slate-900">{pain.titleFa}</h2>
                    <p className="text-[11px] font-mono text-slate-500" dir="ltr">
                      {pain.titleEn}
                    </p>
                  </div>
                  <div className="text-left tabular-nums">
                    <div className="text-base font-bold text-slate-900">
                      {pain.mentionCount.toLocaleString('fa-IR')} اشاره ({pain.sharePct}٪)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {pain.uniquePeopleCount.toLocaleString('fa-IR')} فرد یکتا
                    </div>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(4, pain.sharePct))}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-lg bg-slate-50 p-3.5 space-y-2">
                    <div className="font-semibold text-slate-900">
                      قلاب‌های آماده سوشال مدیا (Reels / LinkedIn / Carousel)
                    </div>
                    <ul className="list-disc pr-4 space-y-1.5 text-slate-700 leading-relaxed">
                      {pain.socialMediaHooksFa.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg bg-emerald-50/50 border border-emerald-100 p-3.5 space-y-2">
                    <div className="font-semibold text-emerald-950">
                      عناوین پیشنهادی مقاله و لندینگ SEO برای goalearnint.com
                    </div>
                    <ul className="list-disc pr-4 space-y-1.5 text-slate-700 leading-relaxed">
                      {pain.websiteSeoTopicsFa.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {pain.sampleQuotes.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {pain.sampleQuotes.map((q) => (
                      <blockquote
                        key={q.recordId}
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700 leading-relaxed"
                      >
                        <span className="font-mono text-[10px] text-slate-400 ml-1">[{q.recordId}]</span>
                        «{q.quote}»
                      </blockquote>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </section>

          {/* Content Pillars Blueprint */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                نقشه ۴ ستون محتوایی پیشنهادی (Content Pillars) برای goalearnint.com
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                طراحی‌شده بر اساس فراوانی چالش‌ها، سوالات و اعتراضات واقعی مشتریان بین‌المللی
              </p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {pack.contentPillars.map((pil) => (
                <div key={pil.pillarId} className="rounded-lg border border-slate-200 p-4 space-y-2.5 text-xs">
                  <div className="font-bold text-slate-900">{pil.pillarTitleFa}</div>
                  <p className="text-slate-600">{pil.corePainAddressedFa}</p>
                  <div className="text-[11px] text-blue-800 bg-blue-50 rounded-md px-2.5 py-1.5">
                    <strong>ریتم پیشنهادی:</strong> {pil.weeklyCadenceSuggestionFa}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 mb-1">ایده‌های سوشال مدیا:</div>
                    <ul className="list-disc pr-4 space-y-1 text-slate-700">
                      {pil.socialPostIdeasFa.map((idea) => (
                        <li key={idea}>{idea}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 mb-1">صفحات سایت و Lead Magnet:</div>
                    <ul className="list-disc pr-4 space-y-1 text-slate-700">
                      {pil.websitePagesAndLeadMagnetsFa.map((page) => (
                        <li key={page}>{page}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="pt-2 border-t border-slate-100 text-[11px] text-emerald-800 font-medium">
                    CTA پیشنهادی: {pil.ctaAngleFa}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Questions Bank, Needs & Destinations */}
      {!loading && pack && activeTab === 'questions' && (
        <div className="space-y-6">
          {/* Destinations + Needs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                مقاصد و بازارهای بین‌المللی پرتقاضا در CRM
              </h2>
              <div className="space-y-2.5">
                {pack.destinations.map((d) => (
                  <div key={d.regionId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{d.labelFa}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {d.mentionCount.toLocaleString('fa-IR')} ({d.sharePct}٪)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${Math.min(100, Math.max(4, d.sharePct * 3))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                نیازهای اصلی مشتریان بین‌الملل (به تفکیک ۳ دوره)
              </h2>
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2 text-right font-semibold">نیاز</th>
                      <th className="px-2 py-2 text-right font-semibold">کل</th>
                      <th className="px-2 py-2 text-right font-semibold">P1</th>
                      <th className="px-2 py-2 text-right font-semibold">P2</th>
                      <th className="px-2 py-2 text-right font-semibold">P3</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {pack.needs.map((n) => (
                      <tr key={n.need}>
                        <td className="px-2.5 py-2 text-slate-800 font-medium">{n.need}</td>
                        <td className="px-2 py-2 font-bold text-slate-900">{n.count.toLocaleString('fa-IR')}</td>
                        <td className="px-2 py-2 text-slate-600">{n.p1Count.toLocaleString('fa-IR')}</td>
                        <td className="px-2 py-2 text-slate-600">{n.p2Count.toLocaleString('fa-IR')}</td>
                        <td className="px-2 py-2 text-slate-600">{n.p3Count.toLocaleString('fa-IR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* FAQ Themes */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              خوشه‌های سوالات پرتکرار مشتریان (مناسب FAQ سایت و ریلز پرسش‌وپاسخ)
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {pack.questionThemes.map((qt) => (
                <div key={qt.themeId} className="rounded-lg border border-slate-200 p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 leading-snug">{qt.questionClusterFa}</h3>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 shrink-0 tabular-nums">
                      {qt.evidenceCount.toLocaleString('fa-IR')} سند
                    </span>
                  </div>
                  <div className="text-[11px] text-blue-800">نیت کاربر: {qt.intentFa}</div>
                  <div className="rounded-md bg-emerald-50/60 p-2.5 text-slate-800">
                    <strong>سوال استاندارد FAQ (SEO):</strong> {qt.seoFaqSchemaQuestionFa}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    <strong className="text-slate-800">زاویه پاسخ محتوایی:</strong> {qt.suggestedAnswerAngleFa}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Verbatim Anonymized Questions Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  آرشیو سوالات و اظهارات واقعی ناشناس مشتریان ({filteredVerbatim.length.toLocaleString('fa-IR')} مورد)
                </h2>
                <p className="text-[11px] text-slate-500">
                  تمامی ایمیل‌ها، شماره تلفن‌ها و لینک‌های شخصی به صورت خودکار حذف شده‌اند.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="جستجو در سوالات واقعی مشتریان"
                  value={questionSearch}
                  onChange={(e) => setQuestionSearch(e.target.value)}
                  placeholder="جستجو در سوالات، چالش‌ها یا پرسونا..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pr-8 pl-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[480px] overflow-y-auto border border-slate-100 rounded-lg">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-right font-semibold w-28">شناسه</th>
                    <th className="px-3 py-2 text-right font-semibold w-52">پرسونا</th>
                    <th className="px-3 py-2 text-right font-semibold">سوال / شرح نیاز واقعی مشتری</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredVerbatim.slice(0, 60).map((v) => (
                    <tr key={`${v.recordId}-${v.field}`} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {v.recordId}
                      </td>
                      <td className="px-3 py-2 text-slate-700 font-medium">{v.personaTitleFa}</td>
                      <td className="px-3 py-2 text-slate-800 leading-relaxed">{v.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: Antigravity API Key Integration */}
      {!loading && pack && activeTab === 'api' && (
        <section aria-label="اتصال API و کلید دسترسی برای Antigravity" className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold">
                  <Code2 className="h-4 w-4" />
                  <span>REST API اختصاصی و بدون PII برای اتصال مستقیم به Antigravity</span>
                </div>
                <h2 className="text-sm font-bold text-slate-900">
                  مدیریت کلید دسترسی (API Key) و Endpoint داده محتوایی
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ابزار تولید محتوای شما در Antigravity می‌تواند داده‌های کامل پرسوناها، دردها، سوالات و ستون‌های محتوایی را در قالب{' '}
                  <strong className="text-slate-900">JSON</strong> یا{' '}
                  <strong className="text-slate-900">Markdown</strong> از این Endpoint دریافت کند. کلیدها صرفاً به صورت هش امن (SHA-256) روی سرور بررسی می‌شوند و خروجی هیچ‌گونه اطلاعات هویتی (PII) ندارد.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={keyActionBusy}
                  onClick={handleIssueKey}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <KeyRound className="h-4 w-4" />
                  {keyStatus?.runtimeKeyActive ? 'صدور کلید موقت جدید (جایگزینی)' : 'صدور کلید API برای Antigravity'}
                </button>

                {keyStatus?.runtimeKeyActive && (
                  <button
                    type="button"
                    disabled={keyActionBusy}
                    onClick={handleRevokeKey}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    لغو کلید موقت
                  </button>
                )}
              </div>
            </div>

            {/* Key Status Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div className="font-semibold text-slate-800">وضعیت کلید دائمی سرور (Secrets)</div>
                <p className="text-slate-600">
                  {keyStatus?.envConfigured
                    ? 'کلید دائمی CONTENT_INTEL_API_KEY در تنظیمات سرور فعال است.'
                    : 'برای کلید دائمی پس از دیپلوی، متغیر CONTENT_INTEL_API_KEY را در پنل Secrets تنظیم کنید.'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div className="font-semibold text-slate-800">وضعیت کلید موقت نشست فعلی</div>
                <p className="text-slate-600">
                  {keyStatus?.runtimeKeyActive
                    ? `کلید فعال با پسوند ••••${keyStatus.runtimeKeySuffix} آماده پذیرش درخواست است.`
                    : 'هنوز کلید موقتی صادر نشده است. با دکمه بالا یک کلید امن بسازید.'}
                </p>
              </div>
            </div>

            {/* One-Time Key Reveal Box */}
            {issuedKeyOnce && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-950">
                    کلید API شما صادر شد (فقط همین یک بار نمایش داده می‌شود):
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyText('api_key', issuedKeyOnce)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                    >
                      {copiedId === 'api_key' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          کپی شد
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          کپی کلید API
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={keyActionBusy}
                      onClick={handleLiveApiTest}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      تست زنده Endpoint
                    </button>
                  </div>
                </div>
                <code
                  dir="ltr"
                  data-testid="issued-api-key"
                  className="block rounded-lg bg-white border border-emerald-200 px-3 py-2 text-xs font-mono text-slate-900 select-all break-all text-left"
                >
                  {issuedKeyOnce}
                </code>
                {liveTestResult && (
                  <div
                    data-testid="live-api-test-result"
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${
                      liveTestResult.ok
                        ? 'bg-emerald-900 text-white'
                        : 'bg-rose-100 text-rose-900 border border-rose-200'
                    }`}
                  >
                    {liveTestResult.summary}
                  </div>
                )}
              </div>
            )}

            {/* Deployment Note */}
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 leading-relaxed">
              <strong>نکته مهم اتصال از Antigravity:</strong> لینک‌های پیش‌نمایش خصوصی (Preview URL) ممکن است پشت لاگین گوگل باشند؛ برای فراخوانی مستقیم از سرور یا اسکریپت‌های Antigravity، اپلیکیشن را با دسترسی عمومی Deploy کنید و مقدار{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">CONTENT_INTEL_API_KEY</code> را در Secrets بگذارید. همچنین در هر لحظه می‌توانید فایل‌های{' '}
              <strong>Markdown (.md)</strong>، <strong>JSON</strong> یا <strong>Excel برای Google Sheets</strong> را مستقیماً از بالای همین صفحه دانلود و وارد فضای کاری Antigravity کنید.
            </div>
          </div>

          {/* Code Snippets */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">نمونه درخواست JSON (cURL)</span>
                <button
                  type="button"
                  onClick={() => copyText('curl', curlSnippet)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === 'curl' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedId === 'curl' ? 'کپی شد' : 'کپی'}
                </button>
              </div>
              <pre
                dir="ltr"
                className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] font-mono overflow-x-auto text-left leading-relaxed"
              >
                {curlSnippet}
              </pre>
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-bold text-slate-900">دریافت مستقیم Markdown برای Prompt</span>
                <button
                  type="button"
                  onClick={() => copyText('md_curl', mdFetchSnippet)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === 'md_curl' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedId === 'md_curl' ? 'کپی شد' : 'کپی'}
                </button>
              </div>
              <pre
                dir="ltr"
                className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] font-mono overflow-x-auto text-left leading-relaxed"
              >
                {mdFetchSnippet}
              </pre>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">نمونه کد Node / Antigravity Tool</span>
                <button
                  type="button"
                  onClick={() => copyText('js', jsSnippet)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === 'js' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedId === 'js' ? 'کپی شد' : 'کپی'}
                </button>
              </div>
              <pre
                dir="ltr"
                className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] font-mono overflow-x-auto text-left leading-relaxed"
              >
                {jsSnippet}
              </pre>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">پارامترهای قابل تنظیم در Query String:</div>
                <ul className="space-y-0.5 font-mono text-[10.5px]" dir="ltr">
                  <li>• format=json | markdown | csv</li>
                  <li>• scope=strict_international | exclude_iran_domestic</li>
                  <li>• persona=PERSONA_EXP_INT_SEEKER (optional filter)</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
