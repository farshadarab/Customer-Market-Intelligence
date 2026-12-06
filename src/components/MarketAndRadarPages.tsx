import React, { useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import {
  CanonicalRecord,
  DashboardPayload,
  OpportunityWeights,
} from '../lib/analytics/types';
import {
  buildTrackComparison,
  DEFAULT_OPPORTUNITY_WEIGHTS,
  evaluateOpportunityWtpAndConfidence,
  scoreOpportunityWithWeights,
} from '../lib/analytics/metricsEngine';

interface MarketPageProps {
  payload: DashboardPayload;
}

export const IranMarketPage: React.FC<MarketPageProps> = ({ payload }) => {
  const { market } = payload;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">
          هوشمندی بازار کار و آموزش ایران (Iran Market Intelligence — External Evidence)
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          منبع بارگذاری‌شده: {market.sourceName} · تاریخ مرجع داده‌های بیرونی:{' '}
          <span className="font-mono">{market.bundleJson.research_metadata?.execution_date ?? '2026-11-16'}</span> · واحد پول: تومان
        </p>
        {market.bundleJson.current_market_context?.macro_summary && (
          <p className="mt-3 text-xs text-slate-700 leading-relaxed border-t border-slate-100 pt-3">
            {market.bundleJson.current_market_context.macro_summary}
          </p>
        )}
      </div>

      {/* Macro & Salary Indicators */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          شاخص‌های کلان اقتصادی، حقوق و بازار کار (Macro & Purchasing Power Indicators)
        </h2>
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 px-2 font-medium">شناسه</th>
              <th className="py-2 px-2 font-medium">شاخص</th>
              <th className="py-2 px-2 font-medium">مقدار و واحد</th>
              <th className="py-2 px-2 font-medium">بازه</th>
              <th className="py-2 px-2 font-medium">منبع و اطمینان</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {market.indicators.map((ind) => (
              <tr key={ind.indicator_id} className="align-top">
                <td className="py-2.5 px-2 font-mono font-semibold text-slate-900">{ind.indicator_id}</td>
                <td className="py-2.5 px-2">
                  <div className="font-semibold text-slate-900">{ind.indicator_name}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{ind.notes}</div>
                </td>
                <td className="py-2.5 px-2 font-mono tabular-nums font-bold text-blue-800 whitespace-nowrap">
                  {ind.value} {ind.unit}
                </td>
                <td className="py-2.5 px-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                  {ind.period_start} تا {ind.period_end}
                </td>
                <td className="py-2.5 px-2">
                  <a
                    href={ind.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                  >
                    <span>{ind.source_title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    اطمینان: {ind.confidence} · {ind.publication_date}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Competitor Benchmark Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          مقایسه رقبا و کشش قیمتی بازار ایران (Competitor Benchmark Matrix)
        </h2>
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 px-2 font-medium">برند رقیب</th>
              <th className="py-2 px-2 font-medium">محصول و فرمت</th>
              <th className="py-2 px-2 font-medium">قیمت (تومان)</th>
              <th className="py-2 px-2 font-medium">مدل قسط / BNPL</th>
              <th className="py-2 px-2 font-medium">نوع شواهد</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {market.competitors.map((c) => (
              <tr key={c.competitor_id} className="align-top">
                <td className="py-2.5 px-2">
                  <a
                    href={c.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-blue-700 hover:underline inline-flex items-center gap-1"
                  >
                    <span>{c.provider}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <div className="text-[11px] text-slate-500 font-mono">{c.competitor_id} · {c.target_segment}</div>
                </td>
                <td className="py-2.5 px-2">
                  <div className="font-medium text-slate-900">{c.offering_name}</div>
                  <div className="text-[11px] text-slate-500">{c.duration} · {c.format}</div>
                </td>
                <td className="py-2.5 px-2 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                  {c.advertised_price}
                </td>
                <td className="py-2.5 px-2 text-slate-700">{c.installment}</td>
                <td className="py-2.5 px-2 text-slate-600">{c.evidence_type}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* External Customer Language & Market Segments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            ادبیات واقعی بازار و نقل‌قول‌های بیرونی مشتریان (External Customer Language)
          </h2>
          <div className="divide-y divide-slate-100">
            {market.customerLanguage.map((q) => (
              <div key={q.quote_id} className="py-3 space-y-1 text-xs">
                <div className="flex items-center justify-between text-slate-500 font-mono">
                  <span>{q.quote_id} · {q.segment_id} · {q.problem_theme}</span>
                  <span>{q.publication_date}</span>
                </div>
                <blockquote className="text-slate-900 font-medium leading-relaxed">
                  «{q.anonymized_quote}»
                </blockquote>
                <div className="text-[11px] text-slate-500">
                  زمینه: {q.context} ·{' '}
                  <a href={q.source_url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                    مشاهده منبع
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-2">
              سگمنت‌های بازار ایران و توان پرداخت
            </h2>
            <div className="divide-y divide-slate-100 text-xs max-h-72 overflow-y-auto">
              {market.segments.map((seg) => (
                <div key={seg.segment_id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{seg.segment_id}: {seg.segment_name}</span>
                    <span className="text-[11px] font-mono text-slate-500">{seg.evidence_level}</span>
                  </div>
                  <div className="text-slate-600">{seg.major_pains}</div>
                  <div className="text-[11px] text-blue-800">توان مالی: {seg.affordability}</div>
                </div>
              ))}
            </div>
          </div>

          {(market.bundleJson.data_limitations ?? []).length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <h3 className="text-xs font-bold text-amber-900 mb-1.5">محدودیت‌های شفاف پژوهش بازار</h3>
              <ul className="space-y-1 text-[11px] text-slate-700">
                {market.bundleJson.data_limitations?.map((lim, i) => (
                  <li key={i}>• {lim}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

interface RadarPageProps {
  payload: DashboardPayload;
  filteredRecords: CanonicalRecord[];
  weights: OpportunityWeights;
  onChangeWeights: (next: OpportunityWeights) => void;
}

export const OpportunityRadarPage: React.FC<RadarPageProps> = ({
  payload,
  filteredRecords,
  weights,
  onChangeWeights,
}) => {
  const [selectedOppId, setSelectedOppId] = useState<string | null>(null);

  const weightSum =
    weights.demand +
    weights.urgency +
    weights.willingnessToPay +
    weights.marketRelevance +
    weights.reachability +
    weights.measurableOutcome +
    weights.deliveryFeasibility +
    weights.mentorAvailability;

  const ranked = payload.market.opportunities
    .map((opp) => ({
      opp,
      ...scoreOpportunityWithWeights(opp, weights),
      wtpAudit: evaluateOpportunityWtpAndConfidence(opp, filteredRecords, weights),
    }))
    .sort((a, b) => b.weightedScore - a.weightedScore);

  const trackComparison = buildTrackComparison(filteredRecords, payload.market);

  const weightFields: Array<{ key: keyof OpportunityWeights; label: string }> = [
    { key: 'demand', label: 'تقاضا (Demand)' },
    { key: 'urgency', label: 'فوریت (Urgency)' },
    { key: 'willingnessToPay', label: 'توان پرداخت (WTP)' },
    { key: 'marketRelevance', label: 'تناسب بازار (Market)' },
    { key: 'reachability', label: 'دسترسی‌پذیری (Reach)' },
    { key: 'measurableOutcome', label: 'خروجی ملموس (Outcome)' },
    { key: 'deliveryFeasibility', label: 'تناسب فرمت (Format)' },
    { key: 'mentorAvailability', label: 'در دسترس بودن منتور' },
  ];

  const activeOpp = ranked.find((r) => r.opp.opportunity_id === selectedOppId) ?? ranked[0];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">
          رادار برنامه، امتیازدهی شفاف فرصت‌ها و مقایسه Track A / Track B
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          مدل امتیازدهی ۱۰۰ امتیازی شفاف و قابل تنظیم توسط مدیرعامل؛ با تغییر وزن معیارها، رتبه‌بندی فرصت‌ها و حکم تجاری (اولویت / پایلوت / تعویق / رد) بلافاصله بازمحاسبه می‌شود.
        </p>
      </div>

      {/* Interactive 8-Criteria Weight Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">تنظیم وزن معیارهای تصمیم‌گیری</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              مجموع وزن‌های فعلی: <strong>{weightSum}</strong> (نرمال‌سازی خودکار بر مبنای ۱۰۰)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChangeWeights(DEFAULT_OPPORTUNITY_WEIGHTS)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            بازگشت به وزن‌های استاندارد
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {weightFields.map((wf) => (
            <div key={wf.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor={`w-${wf.key}`} className="text-slate-700 font-medium">
                  {wf.label}
                </label>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {weights[wf.key]}%
                </span>
              </div>
              <input
                id={`w-${wf.key}`}
                type="range"
                min={0}
                max={40}
                step={1}
                value={weights[wf.key]}
                onChange={(e) =>
                  onChangeWeights({ ...weights, [wf.key]: Number(e.target.value) })
                }
                className="w-full accent-blue-700"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Ranked Opportunities Table + Selected Opportunity Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            جدول رتبه‌بندی فرصت‌های کارگاه و بوت‌کمپ نیمه‌خصوصی
          </h2>
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 px-2 font-medium">رتبه</th>
                <th className="py-2 px-2 font-medium">فرصت / برنامه پیشنهادی</th>
                <th className="py-2 px-2 font-medium">امتیاز اصلی / تعدیل‌شده</th>
                <th className="py-2 px-2 font-medium">تایید تجاری و حکم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ranked.map((item, idx) => {
                const verdictColor =
                  item.verdictCode === 'PRIORITIZE'
                    ? 'text-emerald-700'
                    : item.verdictCode === 'TEST_PILOT'
                    ? 'text-blue-700'
                    : item.verdictCode === 'DEFER'
                    ? 'text-amber-700'
                    : 'text-rose-700';
                const isSelected = activeOpp?.opp.opportunity_id === item.opp.opportunity_id;
                return (
                  <tr
                    key={item.opp.opportunity_id}
                    className={`cursor-pointer hover:bg-slate-50 ${
                      isSelected ? 'bg-blue-50/40' : ''
                    }`}
                  >
                    <td className="py-2.5 px-2 font-mono tabular-nums font-bold text-slate-700">
                      #{idx + 1}
                    </td>
                    <td className="py-2.5 px-2">
                      <button
                        type="button"
                        onClick={() => setSelectedOppId(item.opp.opportunity_id)}
                        className="text-right font-semibold text-slate-900 hover:text-blue-700"
                      >
                        {item.opp.opportunity_name}
                      </button>
                      <div className="text-[11px] text-slate-500">
                        {item.opp.opportunity_id} · سگمنت: {item.opp.target_segment} · WTP: اطمینان {item.wtpAudit.wtpConfidence === 'low' ? 'پایین' : 'متوسط'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">
                      <div className="font-bold text-slate-900">{item.weightedScore}</div>
                      <div className="text-[11px] text-amber-700">تعدیل: {item.wtpAudit.evidenceAdjustedScore}</div>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className={`font-semibold ${verdictColor}`}>{item.verdictFa}</div>
                      {!item.wtpAudit.commerciallyValidated && (
                        <div className="text-[11px] text-amber-800 mt-0.5">
                          تایید تجاری نشده (نیازمند تست WTP)
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {activeOpp && (
          <aside className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="text-xs font-mono text-blue-700">
              {activeOpp.opp.opportunity_id} · اصلی: {activeOpp.weightedScore} · تعدیل‌شده با شواهد: {activeOpp.wtpAudit.evidenceAdjustedScore}
            </div>
            <h3 className="text-sm font-bold text-slate-900">{activeOpp.opp.opportunity_name}</h3>
            {!activeOpp.wtpAudit.commerciallyValidated && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
                وضعیت تایید تجاری: <strong>تایید نشده (Not Commercially Validated)</strong> — درآمد/حقوق کلان به‌عنوان سند WTP لحاظ نشده است.
              </div>
            )}
            <div className="space-y-2 text-xs">
              <div>
                <span className="font-semibold text-slate-700 block">مسئله مشتری:</span>
                <p className="text-slate-600 mt-0.5">{activeOpp.opp.problem}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-700 block">خروجی ملموس برنامه:</span>
                <p className="text-slate-600 mt-0.5">{activeOpp.opp.desired_outcome}</p>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="font-semibold text-slate-900">تفکیک ۴ لایه شواهد WTP:</div>
                <div><strong className="text-slate-700">۱. توان مالی (Ability to Pay):</strong> {activeOpp.wtpAudit.abilityToPayEvidence}</div>
                <div><strong className="text-slate-700">۲. تمایل به پرداخت (WTP):</strong> {activeOpp.wtpAudit.willingnessToPayEvidence}</div>
                <div><strong className="text-slate-700">۳. پذیرش قیمت (Price Acceptance):</strong> {activeOpp.wtpAudit.priceAcceptanceEvidence}</div>
                <div><strong className="text-slate-700">۴. پرداخت تاییدشده (Confirmed Payment):</strong> {activeOpp.wtpAudit.confirmedPaymentEvidence}</div>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <div><strong className="text-slate-800">گیت اجرایی گُل‌اِرن:</strong> {activeOpp.wtpAudit.executionGateFa}</div>
                <div><strong className="text-rose-800">ریسک‌ها:</strong> {activeOpp.opp.risks}</div>
              </div>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                منابع پشتیبان: <span className="font-mono">{activeOpp.opp.source_refs}</span>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Dedicated Track A vs. Track B (3 Student Sub-segments) Comparison */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            ارزیابی تطبیقی Track A در برابر Track B (با تفکیک ۳ پرسونای دانشجویی)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            مطابق پژوهش بازار ایران و شواهد داخلی CRM، هر سه زیرگروه دانشجویی Track B به صورت مجزا از متخصصان باسابقه (Track A) ارزیابی شده‌اند تا ریسک توان پرداخت و انطباق قانونی کاملاً شفاف باشد.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {trackComparison.map((t) => (
            <article key={t.trackId} className="rounded-lg border border-slate-200 p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-slate-900">{t.titleFa}</h3>
                <span className="font-mono font-bold text-blue-800 tabular-nums shrink-0">
                  امتیاز بازار: {t.marketBenchmarkScore}/100
                </span>
              </div>
              <div className="text-slate-500">
                مخاطب: {t.audienceFa} · شواهد CRM مرتبط: <strong className="tabular-nums text-slate-900">{t.crmEvidenceCount}</strong> رکورد (نامتناسب/لغو: {t.crmNotFitOrDropCount})
              </div>
              <div className="space-y-1 pt-2 border-t border-slate-100">
                <div><strong>توان پرداخت:</strong> {t.affordabilityFa}</div>
                <div><strong>فوریت:</strong> {t.urgencyFa}</div>
                <div><strong>فرمت پیشنهادی:</strong> {t.recommendedFormatFa}</div>
                <div className="text-slate-900"><strong>حکم تجاری:</strong> {t.recommendationFa}</div>
                <div className="text-amber-800"><strong>هشدار انطباق / مرز پورتفولیو و سابقه کار:</strong> {t.complianceWarningFa}</div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
