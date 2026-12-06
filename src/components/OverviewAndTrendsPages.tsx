import React from 'react';
import {
  CanonicalRecord,
  DashboardPayload,
  OpportunityWeights,
} from '../lib/analytics/types';
import {
  computeKpis,
  computeNeedsMatrix,
  computePeriodBreakdown,
  computePersonaClusters,
  scoreOpportunityWithWeights,
  SERVICE_LABELS_FA,
} from '../lib/analytics/metricsEngine';

interface OverviewPageProps {
  payload: DashboardPayload;
  filteredRecords: CanonicalRecord[];
  weights: OpportunityWeights;
  onSelectRecord: (record: CanonicalRecord) => void;
  onNavigate: (tab: string) => void;
}

export const ExecutiveOverviewPage: React.FC<OverviewPageProps> = ({
  payload,
  filteredRecords,
  weights,
  onSelectRecord,
  onNavigate,
}) => {
  const kpis = computeKpis(filteredRecords);
  const periods = computePeriodBreakdown(filteredRecords);
  const topNeeds = computeNeedsMatrix(filteredRecords).slice(0, 6);
  const personas = computePersonaClusters(filteredRecords).slice(0, 4);
  const rankedOpportunities = [...payload.market.opportunities]
    .map((opp) => ({
      opp,
      ...scoreOpportunityWithWeights(opp, weights),
    }))
    .sort((a, b) => b.weightedScore - a.weightedScore)
    .slice(0, 5);

  const serviceBreakdown = Object.entries(SERVICE_LABELS_FA)
    .map(([key, label]) => {
      const count = filteredRecords.filter((r) => r.canonicalService === key).length;
      return { key, label, count };
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  const maxService = serviceBreakdown[0]?.count || 1;
  const maxPeriod = Math.max(...periods.map((p) => p.rawRecords), 1);

  return (
    <div className="space-y-6">
      {/* Executive Header & Data Origin Notice */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900">
              خلاصه اجرایی هوشمندی مشتریان و بازار گُل‌اِرن
            </h1>
            <p className="text-xs text-slate-500">
              منبع فعال: {payload.activeSnapshot.label} · به‌روزرسانی:{' '}
              <span className="font-mono tabular-nums">
                {payload.activeSnapshot.createdAt.slice(0, 16).replace('T', ' ')}
              </span>{' '}
              · شاخص کلان CPI ایران (مهر ۱۴۰۵):{' '}
              <span className="font-mono tabular-nums">
                {payload.market.bundleJson.current_market_context?.cpi_index_mehr_1405 ?? '۷۶۱.۸'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('sources')}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              مدیریت Google Sheets و کامنت‌ها
            </button>
            <button
              type="button"
              onClick={() => onNavigate('radar')}
              className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              ماتریس تصمیم فرصت‌ها (Track A / B)
            </button>
          </div>
        </div>

        {/* Evidence Layer Legend (Unboxed clean metadata) */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
          <span>تفکیک لایه شواهد:</span>
          <span>۱. شواهد داخلی CRM (فرم‌ها و اظهارات مشتری)</span>
          <span aria-hidden="true">·</span>
          <span>۲. یادداشت/کامنت تیم گُل‌اِرن (مشاهدات مشاوران)</span>
          <span aria-hidden="true">·</span>
          <span>۳. شواهد بیرونی بازار ایران (آمار رسمی و رقبا)</span>
          <span aria-hidden="true">·</span>
          <span>۴. استنتاج و فرضیه‌های نیازمند پایلوت</span>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">افراد یکتا (Deduplicated)</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.uniquePeople.toLocaleString('fa-IR')}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            از مجموع {kpis.totalRawRecords.toLocaleString('fa-IR')} رکورد خام ({kpis.duplicateRecords.toLocaleString('fa-IR')} تکراری)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">پرداخت تاییدشده / اقساطی</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">
            {(kpis.paidCount + kpis.partialPaidCount).toLocaleString('fa-IR')}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            نرخ تبدیل ثبت‌شده: {kpis.confirmedConversionRatePct}% · در مرحله پروپوزال: {kpis.proposalStageCount.toLocaleString('fa-IR')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">نامتناسب (Not Fit) یا لغوشده</div>
          <div className="mt-1.5 text-2xl font-bold text-rose-700 tabular-nums">
            {(kpis.notFitCount + kpis.canceledCount).toLocaleString('fa-IR')}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            نامتناسب: {kpis.notFitCount.toLocaleString('fa-IR')} · لغوشده: {kpis.canceledCount.toLocaleString('fa-IR')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">پوشش شواهد متنی و مالی</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.withCustomerTextCount.toLocaleString('fa-IR')}
          </div>
          <div className="mt-1 text-xs text-amber-700 tabular-nums">
            وضعیت مالی نامشخص/خالی: {kpis.unknownPaymentCount.toLocaleString('fa-IR')} رکورد (صفر فرض نشده)
          </div>
        </div>
      </div>

      {/* Two-Column Core Intelligence: Period Shift + Service Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-slate-900">تغییر حجم تقاضا در ۳ دوره تاریخی CRM</h2>
            <button
              type="button"
              onClick={() => onNavigate('trends')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              مشاهده مقایسه کامل
            </button>
          </div>
          <div className="space-y-4">
            {periods.map((p) => {
              const widthPct = Math.max(4, Math.round((p.rawRecords / maxPeriod) * 100));
              return (
                <div key={p.periodId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{p.label}</span>
                    <span className="text-slate-600 tabular-nums">
                      {p.rawRecords.toLocaleString('fa-IR')} رکورد · {p.uniquePeople.toLocaleString('fa-IR')} فرد یکتا
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded bg-blue-700 transition-all"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    پرداخت تاییدشده: {p.paidOrInstallment} · پروپوزال/جلسه: {p.proposalOrSession} · نامتناسب/لغو: {p.notFitOrCanceled}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-slate-900">توزیع سرویس‌های درخواستی مشتریان</h2>
            <button
              type="button"
              onClick={() => onNavigate('funnel')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              تحلیل قیف و پرداخت
            </button>
          </div>
          <div className="space-y-3">
            {serviceBreakdown.slice(0, 6).map((item) => {
              const pct = filteredRecords.length
                ? ((item.count / filteredRecords.length) * 100).toFixed(1)
                : '0';
              const barPct = Math.max(4, Math.round((item.count / maxService) * 100));
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-800 font-medium">{item.label}</span>
                    <span className="text-slate-600 tabular-nums">
                      {item.count.toLocaleString('fa-IR')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded bg-slate-100 overflow-hidden">
                    <div className="h-full rounded bg-slate-700" style={{ width: `${barPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Top Opportunities + Top Customer Needs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-slate-900">
              برترین فرصت‌های پیشنهادی بازار ایران (امتیازدهی وزن‌دار)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('radar')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              تنظیم وزن‌ها
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">فرصت</th>
                  <th className="py-2 font-medium text-left">امتیاز</th>
                  <th className="py-2 font-medium">حکم تصمیم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankedOpportunities.map((item) => (
                  <tr key={item.opp.opportunity_id} className="hover:bg-slate-50">
                    <td className="py-2.5 pl-3">
                      <div className="font-medium text-slate-900">{item.opp.opportunity_name}</div>
                      <div className="text-[11px] text-slate-500">
                        سگمنت: {item.opp.target_segment} · سطح شواهد: {item.opp.evidence_level}
                      </div>
                    </td>
                    <td className="py-2.5 text-left font-mono font-bold text-slate-900 tabular-nums">
                      {item.weightedScore}
                    </td>
                    <td className="py-2.5 pr-2 text-slate-700">{item.verdictFa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-slate-900">
              نیازهای پرتکرار استخراج‌شده از فرم‌ها (Internal CRM)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('needs')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              ماتریس کامل نیازها
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {topNeeds.map((n) => (
              <div key={n.need} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">{n.need}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    پرداخت‌شده: {n.paidOrInstallment} · جلسه/پروپوزال: {n.proposalOrSession} · نامتناسب: {n.notFitCount}
                  </div>
                </div>
                <div className="font-mono font-semibold text-slate-800 tabular-nums shrink-0">
                  {n.count.toLocaleString('fa-IR')} ({n.sharePct}%)
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Personas & Sample Verifiable Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-slate-900">خوشه‌های اصلی مخاطبان گُل‌اِرن</h2>
            <button
              type="button"
              onClick={() => onNavigate('personas')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              مشاهده همه پرسوناها
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {personas.map((p) => (
              <div key={p.personaId} className="py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{p.definition.titleFa}</span>
                  <span className="text-slate-700 tabular-nums">
                    {p.recordCount.toLocaleString('fa-IR')} رکورد ({p.sharePct}%)
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  سگمنت بازار: {p.definition.marketSegmentRef} · توان پرداخت: {p.definition.wtpSignalFa}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-slate-900">نمونه رکوردهای قابل ردیابی (کلیک برای بررسی)</h2>
            <button
              type="button"
              onClick={() => onNavigate('evidence')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              کاوشگر شواهد
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredRecords
              .filter((r) => r.customerStatements.length > 0 || r.internalNotes.length > 0)
              .slice(0, 5)
              .map((rec) => (
                <button
                  key={rec.recordId}
                  type="button"
                  onClick={() => onSelectRecord(rec)}
                  className="w-full text-right py-2.5 hover:bg-slate-50 transition-colors block"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                    <span>
                      {rec.recordId} · {rec.personKey} · {rec.normalizedDate || 'بدون تاریخ'}
                    </span>
                    <span className="text-blue-700 font-sans font-medium">
                      {SERVICE_LABELS_FA[rec.canonicalService]}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-800 line-clamp-1">
                    {rec.customerStatements[0]?.text || rec.internalNotes[0]?.text}
                  </div>
                </button>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
};

interface HistoricalTrendsPageProps {
  filteredRecords: CanonicalRecord[];
  payload: DashboardPayload;
}

export const HistoricalTrendsPage: React.FC<HistoricalTrendsPageProps> = ({
  filteredRecords,
  payload,
}) => {
  const periods = computePeriodBreakdown(filteredRecords);

  // Build monthly series for valid dated records
  const monthMap = new Map<string, { total: number; p1: number; p2: number; p3: number }>();
  for (const r of filteredRecords) {
    if (!r.normalizedDate) continue;
    const ym = r.normalizedDate.slice(0, 7);
    const cur = monthMap.get(ym) ?? { total: 0, p1: 0, p2: 0, p3: 0 };
    cur.total++;
    if (r.periodId === 'P1') cur.p1++;
    if (r.periodId === 'P2') cur.p2++;
    if (r.periodId === 'P3') cur.p3++;
    monthMap.set(ym, cur);
  }
  const monthly = [...monthMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const maxMonth = Math.max(...monthly.map((m) => m[1].total), 1);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">
          تحلیل روند ۳ دوره تاریخی CRM و مقایسه با تحولات بازار ایران
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          بازه‌های تاریخی بر اساس تاریخ‌های واقعی استخراج‌شده از ۳ پایگاه CRM تنظیم شده‌اند (دوره ۱: ۲۰۲۳–۲۰۲۴ · دوره ۲: ۲۰۲۵–نیمه ۲۰۲۶ · دوره ۳: اوت–نوامبر ۲۰۲۶).
        </p>
      </div>

      {/* Monthly Timeline Bar Chart (Pure accessible HTML/SVG) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-4">
          توزیع ماهانه تقاضای ثبت‌شده ({monthly.length} ماه دارای داده معتبر)
        </h2>
        {monthly.length === 0 ? (
          <p className="text-xs text-slate-500">رکورد تاریخ‌داری در فیلتر فعلی وجود ندارد.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[640px] flex items-end gap-1.5 h-44 pt-6 border-b border-slate-200">
              {monthly.map(([ym, stats]) => {
                const hPct = Math.max(6, Math.round((stats.total / maxMonth) * 100));
                const barColor =
                  stats.p3 > 0 ? 'bg-blue-700' : stats.p2 > 0 ? 'bg-slate-600' : 'bg-slate-400';
                return (
                  <div
                    key={ym}
                    className="flex-1 flex flex-col items-center justify-end h-full group"
                    title={`${ym}: ${stats.total} رکورد`}
                  >
                    <span className="text-[10px] font-mono text-slate-600 tabular-nums mb-1">
                      {stats.total}
                    </span>
                    <div
                      className={`w-full rounded-t ${barColor} transition-all`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="min-w-[640px] flex items-center gap-1.5 pt-2">
              {monthly.map(([ym], idx) => (
                <div
                  key={ym}
                  className="flex-1 text-center text-[10px] font-mono text-slate-500 tabular-nums truncate"
                >
                  {idx % 3 === 0 || idx === monthly.length - 1 ? ym : ''}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3-Period Side-by-Side Comparison Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 mb-4">جدول مقایسه ساختاریافته بین دوره‌ها</h2>
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2.5 px-3 font-medium">دوره</th>
              <th className="py-2.5 px-3 font-medium">حجم خام / یکتا</th>
              <th className="py-2.5 px-3 font-medium">نتیجه قیف</th>
              <th className="py-2.5 px-3 font-medium">سرویس‌های غالب</th>
              <th className="py-2.5 px-3 font-medium">نیازها و موانع پرتکرار</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {periods.map((p) => (
              <tr key={p.periodId} className="align-top">
                <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                  {p.label}
                </td>
                <td className="py-3 px-3 tabular-nums text-slate-800">
                  {p.rawRecords.toLocaleString('fa-IR')} خام / {p.uniquePeople.toLocaleString('fa-IR')} یکتا
                </td>
                <td className="py-3 px-3 tabular-nums text-slate-700">
                  <div>پرداخت/قسطی: {p.paidOrInstallment}</div>
                  <div>پروپوزال/جلسه: {p.proposalOrSession}</div>
                  <div>نامتناسب/لغو: {p.notFitOrCanceled}</div>
                </td>
                <td className="py-3 px-3 text-slate-700 space-y-1">
                  {p.topServices.map((s) => (
                    <div key={s.service} className="tabular-nums">
                      {s.label} ({s.count})
                    </div>
                  ))}
                </td>
                <td className="py-3 px-3 text-slate-700 space-y-1">
                  {p.topNeeds.slice(0, 3).map((n) => (
                    <div key={n.tag} className="tabular-nums">
                      نیاز: {n.tag} ({n.count})
                    </div>
                  ))}
                  {p.topObjections.slice(0, 2).map((o) => (
                    <div key={o.tag} className="text-rose-700 tabular-nums">
                      مانع: {o.tag} ({o.count})
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* External Market Context Period Overlay */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          تطبیق با ۳ دوره تحول بازار ایران (شواهد بیرونی پژوهش بازار)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(payload.market.bundleJson.time_periods ?? []).map((tp) => (
            <div key={tp.period_id} className="rounded-lg border border-slate-200 p-4">
              <div className="text-xs font-mono text-blue-700">
                {tp.period_id} · {tp.start_date} تا {tp.end_date}
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">{tp.name}</div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{tp.characteristics}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
