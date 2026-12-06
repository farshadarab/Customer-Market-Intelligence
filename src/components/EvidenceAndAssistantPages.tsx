import React, { useState } from 'react';
import { Send, Loader2, ExternalLink } from 'lucide-react';
import {
  CanonicalRecord,
  DashboardPayload,
  GlobalFilters,
} from '../lib/analytics/types';
import {
  PAYMENT_LABELS_FA,
  SERVICE_LABELS_FA,
  STAGE_LABELS_FA,
} from '../lib/analytics/metricsEngine';

interface EvidenceExplorerPageProps {
  payload: DashboardPayload;
  filteredRecords: CanonicalRecord[];
  onSelectRecord: (rec: CanonicalRecord) => void;
}

export const EvidenceExplorerPage: React.FC<EvidenceExplorerPageProps> = ({
  payload,
  filteredRecords,
  onSelectRecord,
}) => {
  const [tab, setTab] = useState<'crm' | 'external'>('crm');
  const [page, setPage] = useState(0);
  const pageSize = 25;

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const slice = filteredRecords.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              کاوشگر جامع شواهد و ردیابی رکوردها (Evidence Explorer)
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              ردیابی دقیق از سطح نمودار تا ردیف شیت اصلی (بدون نمایش اطلاعات هویتی PII) و لینک مستقیم منابع پژوهش بازار ایران.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('crm')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                tab === 'crm' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              شواهد داخلی CRM ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('external')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                tab === 'external' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              منابع بیرونی بازار ({payload.market.indicators.length + payload.market.competitors.length})
            </button>
          </div>
        </div>
      </div>

      {tab === 'crm' ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 px-2 font-medium">شناسه ردیف</th>
                  <th className="py-2 px-2 font-medium">کلید فرد (Person Key)</th>
                  <th className="py-2 px-2 font-medium">تاریخ / دوره</th>
                  <th className="py-2 px-2 font-medium">سرویس</th>
                  <th className="py-2 px-2 font-medium">مرحله و پرداخت</th>
                  <th className="py-2 px-2 font-medium">پیش‌نمایش شواهد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slice.map((r) => (
                  <tr key={r.recordId} className="hover:bg-slate-50 align-top">
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectRecord(r)}
                        className="font-mono font-semibold text-blue-700 hover:underline"
                      >
                        {r.recordId}
                      </button>
                      <div className="text-[11px] text-slate-400">{r.sectionName}</div>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-slate-700 whitespace-nowrap">
                      {r.personKey}
                      {r.duplicateGroupSize > 1 && (
                        <span className="block text-[10px] text-amber-700">
                          تکرار: {r.duplicateGroupSize}x
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {r.normalizedDate || 'ثبت‌نشده'}
                      <span className="block text-[10px] text-slate-400">{r.periodId}</span>
                    </td>
                    <td className="py-2.5 px-2 text-slate-800">{SERVICE_LABELS_FA[r.canonicalService]}</td>
                    <td className="py-2.5 px-2 text-slate-700">
                      <div>{STAGE_LABELS_FA[r.canonicalStage]}</div>
                      <div className="text-[11px] text-slate-500">{PAYMENT_LABELS_FA[r.paymentStatus]}</div>
                    </td>
                    <td className="py-2.5 px-2 text-slate-600 max-w-md">
                      <div className="line-clamp-2">
                        {r.customerStatements[0]?.text ||
                          r.internalNotes[0]?.text ||
                          'بدون توضیح متنی'}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-slate-500 tabular-nums">
              صفحه {safePage + 1} از {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
              >
                صفحه قبل
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
              >
                صفحه بعد
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">فهرست منابع بیرونی مستند (External URLs)</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {payload.market.indicators.map((ind) => (
              <div key={ind.indicator_id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-slate-900 ml-2">{ind.indicator_id}</span>
                  <span className="font-medium text-slate-800">{ind.indicator_name}</span>
                  <span className="text-slate-500 mr-2">({ind.value} {ind.unit})</span>
                </div>
                <a
                  href={ind.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                >
                  <span>{ind.source_title}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
            {payload.market.competitors.map((c) => (
              <div key={c.competitor_id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-slate-900 ml-2">{c.competitor_id}</span>
                  <span className="font-medium text-slate-800">{c.provider} — {c.offering_name}</span>
                  <span className="text-slate-500 mr-2">({c.advertised_price} {c.currency})</span>
                </div>
                <a
                  href={c.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                >
                  <span>صفحه منبع</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

interface AiAssistantPageProps {
  filters: GlobalFilters;
  filteredCount: number;
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'error';
  text: string;
  meta?: string;
}

const SUGGESTED_PROMPTS = [
  'بر اساس داده‌های ۳ دوره CRM و پژوهش بازار ایران، اولین کارگاه پولی کم‌ریسک گل‌ارن چه موضوع، قیمت و قیف تبدیلی باید داشته باشد؟',
  'شواهد CRM و بازار درباره Track A در مقایسه با سه گروه دانشجویی Track B چه حکمی می‌دهد؟',
  'چرا بخش بزرگی از لیدهای Master CRM در وضعیت Not Fit یا پروپوزال بی‌پاسخ متوقف شده‌اند؟ با تفکیک شواهد داخلی و یادداشت تیم پاسخ بده.',
  'با توجه به سطح قیمت رقبا (مثل پروداکت پلن و دیجی‌نکست) و شرایط فعلی ایران، چه تضمین‌ها و مدل پرداختی ریسک خرید را کم می‌کند؟',
];

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({
  filters,
  filteredCount,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const askQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const resp = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed, filters }),
      });
      const data = (await resp.json()) as {
        answer?: string;
        model?: string;
        recordsAnalyzed?: number;
        error?: string;
      };
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'error', text: data.error || 'خطا در دریافت پاسخ از دستیار هوشمند' },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.answer || '',
            meta: `مبتنی بر ${data.recordsAnalyzed ?? filteredCount} رکورد بدون PII و بسته پژوهش بازار ایران`,
          },
        ]);
      }
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'error',
          text: err instanceof Error ? err.message : 'خطای ارتباط با سرور',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">
          دستیار تصمیم‌سازی هوشمند مدیرعامل و مارکتینگ (AI Decision Assistant)
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          پرسش‌های خود را به فارسی یا انگلیسی بپرسید. فقط آمار تجمیع‌شده، شواهد ماسک‌شده (بدون PII) و پژوهش بازار ایران به مدل سرور ارسال می‌شود و پاسخ با تفکیک شواهد داخلی، یادداشت تیم، شواهد بازار و استنتاج ارائه می‌گردد.
        </p>
      </div>

      {/* Quick Prompts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {SUGGESTED_PROMPTS.map((p, i) => (
          <button
            key={i}
            type="button"
            disabled={loading}
            onClick={() => askQuestion(p)}
            className="text-right rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-800 hover:border-blue-400 hover:bg-blue-50/30 transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Conversation Transcript */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="space-y-4 min-h-[240px] max-h-[520px] overflow-y-auto">
          {messages.length === 0 ? (
            <div className="text-xs text-slate-500 py-10 text-center">
              یکی از پرسش‌های پیشنهادی بالا را انتخاب کنید یا سوال تحلیلی خود را در کادر زیر بنویسید.
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-4 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white mr-8'
                    : m.role === 'error'
                    ? 'bg-rose-50 border border-rose-200 text-rose-900'
                    : 'bg-slate-50 border border-slate-200 text-slate-900 ml-8'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.text}</div>
                {m.meta && (
                  <div className="mt-2 pt-2 border-t border-slate-200 text-[11px] text-slate-500">
                    {m.meta}
                  </div>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>در حال تحلیل شواهد CRM و پژوهش بازار ایران...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="flex items-center gap-2 pt-3 border-t border-slate-200"
        >
          <label htmlFor="ai-question-input" className="sr-only">
            پرسش استراتژیک شما
          </label>
          <input
            id="ai-question-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="پرسش استراتژیک خود را درباره مشتریان، قیمت‌گذاری، یا فرصت‌های بازار بنویسید..."
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            ارسال
          </button>
        </form>
      </section>
    </div>
  );
};
