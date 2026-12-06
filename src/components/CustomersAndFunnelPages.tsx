import React, { useState } from 'react';
import { CanonicalRecord, CanonicalStage, PaymentStatus } from '../lib/analytics/types';
import {
  computeNeedsMatrix,
  computePersonaClusters,
  computePersonProfiles,
  PAYMENT_LABELS_FA,
  PERSONA_DEFINITIONS,
  SERVICE_LABELS_FA,
  STAGE_LABELS_FA,
} from '../lib/analytics/metricsEngine';

interface RecordSelectProps {
  filteredRecords: CanonicalRecord[];
  onSelectRecord: (rec: CanonicalRecord) => void;
}

export const PersonasPage: React.FC<RecordSelectProps> = ({ filteredRecords, onSelectRecord }) => {
  const clusters = computePersonaClusters(filteredRecords);
  const personProfiles = computePersonProfiles(filteredRecords);
  const crossPersonaPeople = personProfiles.filter((p) => p.isCrossPersonaDuplicate);
  const multiSubmissionPeople = personProfiles.filter((p) => p.recordCount > 1);
  const unclassifiedCluster = clusters.find((c) => c.personaId === 'PERSONA_UNCLASSIFIED');
  const byId = new Map(filteredRecords.map((r) => [r.recordId, r]));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h1 className="text-lg font-bold text-slate-900">
          پرسوناها و خوشه‌های داده‌محور مشتریان (Customer Personas &amp; Person-Level Integrity)
        </h1>
        <p className="text-xs text-slate-500">
          طبقه‌بندی هم در سطح ردیف (Row-Level) و هم در سطح فرد یکتا (Person-Level) انجام می‌شود. رکوردهای فاقد شواهد کافی به جای ورود خودکار به «کشف مسیر شغلی» در دسته مستقل «نامشخص / شواهد ناکافی» نگهداری شده‌اند.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs tabular-nums">
          <div>
            <span className="text-slate-500 block">افراد یکتا (Person-Level)</span>
            <strong className="text-slate-900 text-sm">{personProfiles.length.toLocaleString('fa-IR')}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">افراد با بیش از ۱ ثبت‌نام</span>
            <strong className="text-blue-700 text-sm">{multiSubmissionPeople.length.toLocaleString('fa-IR')}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">همپوشانی بین‌پرسونایی</span>
            <strong className="text-amber-700 text-sm">{crossPersonaPeople.length.toLocaleString('fa-IR')}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">نامشخص / شواهد ناکافی</span>
            <strong className="text-rose-700 text-sm">
              {(unclassifiedCluster?.recordCount ?? 0).toLocaleString('fa-IR')} ردیف
            </strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {clusters.map((c) => (
          <article key={c.personaId} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{c.definition.titleFa}</h2>
                <div className="mt-1 text-xs text-slate-500">
                  سگمنت بازار: <span className="font-mono">{c.definition.marketSegmentRef}</span>
                  {c.isEmergingCluster && ' · خوشه نوظهور (نمونه محدود < ۱۵)'}
                </div>
              </div>
              <div className="text-left font-mono tabular-nums shrink-0">
                <div className="text-base font-bold text-slate-900">
                  {c.recordCount.toLocaleString('fa-IR')}
                </div>
                <div className="text-[11px] text-slate-500">
                  {c.uniquePeople.toLocaleString('fa-IR')} یکتا · {c.sharePct}%
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{c.definition.summaryFa}</p>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs tabular-nums">
              <div>
                <span className="text-slate-500 block">پرداخت / قسطی</span>
                <strong className="text-emerald-700">{c.paidOrInstallment}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">جلسه / پروپوزال</span>
                <strong className="text-blue-700">{c.proposalOrSession}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">نامتناسب (Not Fit)</span>
                <strong className="text-rose-700">{c.notFitCount}</strong>
              </div>
            </div>

            <div className="text-xs space-y-1.5 pt-2 border-t border-slate-100">
              <div>
                <span className="text-slate-500">توان و الگوی پرداخت: </span>
                <span className="text-slate-800">{c.definition.wtpSignalFa}</span>
              </div>
              <div>
                <span className="text-slate-500">نیازهای غالب: </span>
                <span className="text-slate-800">
                  {c.topNeeds.length > 0 ? c.topNeeds.join(' · ') : 'داده متنی محدود'}
                </span>
              </div>
              {c.topObjections.length > 0 && (
                <div>
                  <span className="text-slate-500">موانع پرتکرار: </span>
                  <span className="text-rose-700">{c.topObjections.join(' · ')}</span>
                </div>
              )}
            </div>

            {c.sampleRecordIds.length > 0 && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-500">نمونه شواهد:</span>
                {c.sampleRecordIds.map((rid) => {
                  const rec = byId.get(rid);
                  if (!rec) return null;
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => onSelectRecord(rec)}
                      className="font-mono text-blue-700 hover:underline whitespace-nowrap"
                    >
                      {rid}
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Person-Level Primary Persona, Secondary Needs & Cross-Persona Duplicates */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            تجمیع سطح فرد (Person-Level): پرسونای اصلی، نیازهای ثانویه و تاریخچه درخواست‌ها
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            نمایش افراد دارای چند ثبت‌نام یا تغییر پرسونا در طول زمان (بدون نمایش نام یا اطلاعات تماس).
          </p>
        </div>
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 px-2 font-medium">شناسه یکتا (Person Key)</th>
              <th className="py-2 px-2 font-medium">پرسونای اصلی</th>
              <th className="py-2 px-2 font-medium">سابقه درخواست‌ها در طول زمان</th>
              <th className="py-2 px-2 font-medium">نیازهای ثانویه استخراج‌شده</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {multiSubmissionPeople.slice(0, 20).map((p) => (
              <tr key={p.personKey} className="align-top hover:bg-slate-50/70">
                <td className="py-2.5 px-2 font-mono text-slate-900 whitespace-nowrap">
                  <div>{p.personKey}</div>
                  <div className="text-[11px] text-slate-500">
                    {p.recordCount} رکورد{p.isCrossPersonaDuplicate ? ' · چندپرسونایی' : ''}
                  </div>
                </td>
                <td className="py-2.5 px-2 text-slate-800 min-w-[180px]">
                  <div className="font-semibold">
                    {PERSONA_DEFINITIONS[p.primaryPersonaId]?.titleFa ?? p.primaryPersonaId}
                  </div>
                  {p.distinctPersonas.length > 1 && (
                    <div className="text-[11px] text-amber-800 mt-0.5">
                      پرسوناهای ثبت‌شده: {p.distinctPersonas.map((id) => PERSONA_DEFINITIONS[id]?.titleFa ?? id).join(' / ')}
                    </div>
                  )}
                </td>
                <td className="py-2.5 px-2 space-y-1 min-w-[260px]">
                  {p.serviceHistory.map((h) => {
                    const rec = byId.get(h.recordId);
                    return (
                      <div key={h.recordId} className="text-[11px] text-slate-700">
                        {rec && (
                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec)}
                            className="font-mono text-blue-700 hover:underline ml-1"
                          >
                            [{h.recordId}]
                          </button>
                        )}
                        <span className="font-mono text-slate-500">{h.normalizedDate || 'بدون تاریخ'}</span>
                        {' · '}
                        <span>{SERVICE_LABELS_FA[h.canonicalService]}</span>
                        {' · '}
                        <span className="text-slate-500">{h.rawStatus}</span>
                      </div>
                    );
                  })}
                </td>
                <td className="py-2.5 px-2 text-slate-600 min-w-[200px]">
                  {p.secondaryNeeds.length > 0 ? p.secondaryNeeds.join(' · ') : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export const NeedsPage: React.FC<RecordSelectProps> = ({ filteredRecords, onSelectRecord }) => {
  const matrix = computeNeedsMatrix(filteredRecords);
  const byId = new Map(filteredRecords.map((r) => [r.recordId, r]));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">
          نیازها، مشکلات و نقاط درد مشتریان (Customer Needs & Pain Points)
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          طبقه‌بندی چندبرچسبی (Multi-Label) روی اظهارات مشتریان و یادداشت‌ها؛ مقایسه فراوانی تقاضا در مقابل تبدیل واقعی و تغییر بین ۳ دوره.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2.5 px-2 font-medium">نیاز / مسئله استخراج‌شده</th>
              <th className="py-2.5 px-2 font-medium">فراوانی کل</th>
              <th className="py-2.5 px-2 font-medium">توزیع دوره‌ها (P1 / P2 / P3)</th>
              <th className="py-2.5 px-2 font-medium">تبدیل و افت قیف</th>
              <th className="py-2.5 px-2 font-medium">نمونه شواهد</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matrix.map((row) => (
              <tr key={row.need} className="align-top hover:bg-slate-50/70">
                <td className="py-3 px-2 font-semibold text-slate-900 min-w-[210px]">{row.need}</td>
                <td className="py-3 px-2 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                  {row.count.toLocaleString('fa-IR')} ({row.sharePct}%)
                </td>
                <td className="py-3 px-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  {row.p1Count} / {row.p2Count} / {row.p3Count}
                </td>
                <td className="py-3 px-2 tabular-nums text-slate-700">
                  <div>پرداخت/قسطی: {row.paidOrInstallment}</div>
                  <div>پروپوزال/جلسه: {row.proposalOrSession}</div>
                  <div className="text-rose-700">نامتناسب: {row.notFitCount}</div>
                </td>
                <td className="py-3 px-2 space-y-1.5 min-w-[260px]">
                  {row.sampleQuotes.map((q) => {
                    const rec = byId.get(q.recordId);
                    return (
                      <div key={q.recordId} className="text-[11px] text-slate-600">
                        {rec && (
                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec)}
                            className="font-mono text-blue-700 hover:underline ml-1.5"
                          >
                            [{q.recordId}]
                          </button>
                        )}
                        <span>{q.text}</span>
                      </div>
                    );
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export const FunnelPaymentPage: React.FC<RecordSelectProps> = ({
  filteredRecords,
  onSelectRecord,
}) => {
  const stageEntries = (Object.keys(STAGE_LABELS_FA) as CanonicalStage[])
    .map((stage) => ({
      stage,
      label: STAGE_LABELS_FA[stage],
      count: filteredRecords.filter((r) => r.canonicalStage === stage).length,
    }))
    .filter((s) => s.count > 0);

  const paymentEntries = (Object.keys(PAYMENT_LABELS_FA) as PaymentStatus[])
    .map((status) => ({
      status,
      label: PAYMENT_LABELS_FA[status],
      count: filteredRecords.filter((r) => r.paymentStatus === status).length,
    }))
    .filter((p) => p.count > 0);

  // Aggregate objections from records
  const objCounts = new Map<string, number>();
  for (const r of filteredRecords) {
    for (const o of r.detectedObjections) {
      objCounts.set(o, (objCounts.get(o) ?? 0) + 1);
    }
  }
  const topObjections = [...objCounts.entries()].sort((a, b) => b[1] - a[1]);

  const paidAndProposal = filteredRecords.filter(
    (r) =>
      r.paymentStatus === 'paid' ||
      r.paymentStatus === 'partial_or_installment' ||
      r.canonicalStage === 'proposal_or_contract'
  );

  const maxStage = Math.max(...stageEntries.map((s) => s.count), 1);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">
          تحلیل قیف فروش، وضعیت پرداخت و دلایل ریزش (Funnel & Payment Intelligence)
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          توجه: در CRM 2 و CRM 3 وضعیت «Completed» به معنای اتمام فرایند پیگیری/مشاوره بدون ثبت مبلغ پرداخت بوده است و در اینجا با پرداخت تاییدشده یکسان فرض نشده است. فیلدهای مالی خالی نیز به عنوان «نامشخص» گزارش می‌شوند.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">توزیع مراحل قیف فروش (Canonical Stages)</h2>
          <div className="space-y-3">
            {stageEntries.map((s) => {
              const pct = filteredRecords.length
                ? ((s.count / filteredRecords.length) * 100).toFixed(1)
                : '0';
              const w = Math.max(4, Math.round((s.count / maxStage) * 100));
              const barCls =
                s.stage === 'paid_or_active'
                  ? 'bg-emerald-600'
                  : s.stage === 'not_fit_or_disqualified' || s.stage === 'canceled_or_closed'
                  ? 'bg-rose-600'
                  : 'bg-blue-700';
              return (
                <div key={s.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{s.label}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {s.count.toLocaleString('fa-IR')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded ${barCls}`} style={{ width: `${w}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-3">وضعیت پرداخت و قطعیت درآمدی</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {paymentEntries.map((p) => (
                <div key={p.status} className="py-2 flex items-center justify-between">
                  <span className="text-slate-800 font-medium">{p.label}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {p.count.toLocaleString('fa-IR')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-900 mb-2">
              دلایل ریزش، عدم تطابق و موانع پرداخت (از یادداشت مشاوران و مشتریان)
            </h3>
            {topObjections.length === 0 ? (
              <p className="text-xs text-slate-500">مانع مشخصی در فیلتر فعلی ثبت نشده است.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {topObjections.map(([obj, count]) => (
                  <div key={obj} className="flex items-center justify-between text-slate-700">
                    <span>{obj}</span>
                    <span className="font-mono tabular-nums font-semibold">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Paid & Proposal Records Drilldown */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          فهرست رکوردهای تبدیل‌شده (پرداخت کامل / اقساطی) و مرحله پروپوزال/قرارداد ({paidAndProposal.length})
        </h2>
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 px-2 font-medium">شناسه رکورد</th>
              <th className="py-2 px-2 font-medium">تاریخ</th>
              <th className="py-2 px-2 font-medium">سرویس</th>
              <th className="py-2 px-2 font-medium">وضعیت خام / پرداخت</th>
              <th className="py-2 px-2 font-medium">خلاصه یادداشت داخلی</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paidAndProposal.slice(0, 30).map((r) => (
              <tr key={r.recordId} className="hover:bg-slate-50">
                <td className="py-2 px-2">
                  <button
                    type="button"
                    onClick={() => onSelectRecord(r)}
                    className="font-mono text-blue-700 hover:underline"
                  >
                    {r.recordId}
                  </button>
                </td>
                <td className="py-2 px-2 font-mono tabular-nums text-slate-600">
                  {r.normalizedDate || 'نامشخص'}
                </td>
                <td className="py-2 px-2 text-slate-800">{SERVICE_LABELS_FA[r.canonicalService]}</td>
                <td className="py-2 px-2 text-slate-800">
                  {r.rawStatus} · {PAYMENT_LABELS_FA[r.paymentStatus]}
                </td>
                <td className="py-2 px-2 text-slate-600 max-w-md truncate">
                  {r.internalNotes.map((n) => n.text).join(' | ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export const VoiceOfCustomerPage: React.FC<RecordSelectProps> = ({
  filteredRecords,
  onSelectRecord,
}) => {
  const [textScope, setTextScope] = useState<'all' | 'customer' | 'internal'>('all');
  const [localQuery, setLocalQuery] = useState('');

  const items = filteredRecords
    .filter((r) => {
      if (textScope === 'customer' && r.customerStatements.length === 0) return false;
      if (textScope === 'internal' && r.internalNotes.length === 0 && r.linkedComments.length === 0)
        return false;
      if (
        textScope === 'all' &&
        r.customerStatements.length === 0 &&
        r.internalNotes.length === 0 &&
        r.linkedComments.length === 0
      ) {
        return false;
      }
      if (localQuery.trim()) {
        const hay = [
          ...r.customerStatements.map((s) => s.text),
          ...r.internalNotes.map((n) => n.text),
          ...r.linkedComments.map((c) => c.content),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(localQuery.trim().toLowerCase());
      }
      return true;
    })
    .slice(0, 60);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            کاوشگر صدای مشتری و یادداشت‌های تیم (Voice of Customer Explorer)
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            تمام داده‌های هویتی (ایمیل، تلفن، نام و لینکدین) پیش از نمایش ماسک شده‌اند. متن مستقیم مشتری با برچسب شفاف از یادداشت‌ها و کامنت‌های داخلی تیم تفکیک شده است.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTextScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                textScope === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              همه متون ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setTextScope('customer')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                textScope === 'customer' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              فقط اظهارات مشتری
            </button>
            <button
              type="button"
              onClick={() => setTextScope('internal')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                textScope === 'internal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              فقط یادداشت/کامنت تیم گُل‌اِرن
            </button>
          </div>

          <input
            type="search"
            aria-label="فیلتر کلیدواژه در صدای مشتری"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="جستجو بر اساس کلمه کلیدی (مثلاً آلمان، کارآموزی، قیمت، رزومه)..."
            className="flex-1 min-w-[240px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-3">
        {items.map((r) => (
          <article key={r.recordId} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="font-mono tabular-nums">
                {r.recordId} · {r.personKey} · {r.normalizedDate || 'بدون تاریخ'} · {r.periodId}
              </div>
              <div className="flex items-center gap-3">
                <span>{SERVICE_LABELS_FA[r.canonicalService]}</span>
                <button
                  type="button"
                  onClick={() => onSelectRecord(r)}
                  className="font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  مشاهده سند کامل
                </button>
              </div>
            </div>

            {textScope !== 'internal' && r.customerStatements.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-emerald-800">
                  اظهارات مشتری (Customer Text):
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {r.customerStatements.map((s) => `${s.field}: ${s.text}`).join(' | ')}
                </p>
              </div>
            )}

            {textScope !== 'customer' && (r.internalNotes.length > 0 || r.linkedComments.length > 0) && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 space-y-1">
                <div className="text-[11px] font-semibold text-amber-900">
                  مشاهده/یادداشت داخلی تیم گُل‌اِرن (Internal Team Comment — نقل‌قول مشتری نیست):
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {[
                    ...r.internalNotes.map((n) => `${n.field}: ${n.text}`),
                    ...r.linkedComments.map((c) => `[کامنت ${c.author}]: ${c.content}`),
                  ].join(' | ')}
                </p>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
};
