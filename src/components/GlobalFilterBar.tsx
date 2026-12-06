import React from 'react';
import { RotateCcw, Download, Printer, Search } from 'lucide-react';
import {
  CanonicalRecord,
  CanonicalService,
  CanonicalStage,
  GlobalFilters,
  PaymentStatus,
  PeriodId,
  SourceInventoryItem,
} from '../lib/analytics/types';
import {
  PAYMENT_LABELS_FA,
  PERSONA_DEFINITIONS,
  SERVICE_LABELS_FA,
  STAGE_LABELS_FA,
} from '../lib/analytics/metricsEngine';

interface GlobalFilterBarProps {
  filters: GlobalFilters;
  onChange: (next: GlobalFilters) => void;
  onReset: () => void;
  totalCount: number;
  filteredCount: number;
  inventory: SourceInventoryItem[];
  filteredRecords: CanonicalRecord[];
}

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({
  filters,
  onChange,
  onReset,
  totalCount,
  filteredCount,
  inventory,
  filteredRecords,
}) => {
  const uniqueSources = Array.from(new Set(inventory.map((i) => i.sourceId)));

  const handleExportCsv = () => {
    const headers = [
      'recordId',
      'personKey',
      'sourceId',
      'tabName',
      'rowNumber',
      'normalizedDate',
      'periodId',
      'canonicalService',
      'canonicalStage',
      'paymentStatus',
      'personaId',
      'needs',
      'objections',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...filteredRecords.map((r) =>
        [
          r.recordId,
          r.personKey,
          r.sourceId,
          r.tabName,
          r.rowNumber,
          r.normalizedDate ?? '',
          r.periodId,
          r.canonicalService,
          r.canonicalStage,
          r.paymentStatus,
          r.personaId,
          r.detectedNeeds.join(' | '),
          r.detectedObjections.join(' | '),
        ]
          .map(esc)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goalearn-filtered-evidence-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="فیلترهای سراسری داده‌ها"
      className="no-print rounded-xl border border-slate-200 bg-white p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
          <span className="font-semibold text-slate-900">فیلتر سراسری</span>
          <span aria-hidden="true">·</span>
          <span>
            مخرج کسر فعال: <strong className="text-slate-900">{filteredCount.toLocaleString('fa-IR')}</strong> از{' '}
            {totalCount.toLocaleString('fa-IR')} رکورد
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            بازنشانی فیلترها
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            خروجی CSV (بدون PII)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            چاپ گزارش مدیریتی
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="lg:col-span-2">
          <label htmlFor="gf-search" className="sr-only">
            جستجو در نیازها، نظرات و شناسه‌ها
          </label>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="gf-search"
              type="search"
              value={filters.searchQuery}
              onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
              placeholder="جستجو در نیازها، چالش‌ها، یادداشت یا شناسه..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pr-8 pl-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="gf-period" className="sr-only">
            دوره تاریخی
          </label>
          <select
            id="gf-period"
            value={filters.periodId}
            onChange={(e) => onChange({ ...filters, periodId: e.target.value as PeriodId | 'ALL' })}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">همه دوره‌های تاریخی</option>
            <option value="P1">دوره ۱ (۲۰۲۳–۲۰۲۴)</option>
            <option value="P2">دوره ۲ (۲۰۲۵–نیمه ۲۰۲۶)</option>
            <option value="P3">دوره ۳ (اوت–نوامبر ۲۰۲۶)</option>
            <option value="UNKNOWN">تاریخ نامشخص</option>
          </select>
        </div>

        <div>
          <label htmlFor="gf-source" className="sr-only">
            منبع CRM
          </label>
          <select
            id="gf-source"
            value={filters.sourceId}
            onChange={(e) => onChange({ ...filters, sourceId: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">همه منابع CRM</option>
            {uniqueSources.map((sid) => (
              <option key={sid} value={sid}>
                {sid}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="gf-service" className="sr-only">
            سرویس درخواستی
          </label>
          <select
            id="gf-service"
            value={filters.service}
            onChange={(e) =>
              onChange({ ...filters, service: e.target.value as CanonicalService | 'ALL' })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">همه سرویس‌ها</option>
            {Object.entries(SERVICE_LABELS_FA).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="gf-payment" className="sr-only">
            وضعیت پرداخت
          </label>
          <select
            id="gf-payment"
            value={filters.paymentStatus}
            onChange={(e) =>
              onChange({ ...filters, paymentStatus: e.target.value as PaymentStatus | 'ALL' })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">همه وضعیت‌های پرداخت</option>
            {Object.entries(PAYMENT_LABELS_FA).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div>
          <label htmlFor="gf-stage" className="sr-only">
            مرحله قیف
          </label>
          <select
            id="gf-stage"
            value={filters.stage}
            onChange={(e) =>
              onChange({ ...filters, stage: e.target.value as CanonicalStage | 'ALL' })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">همه مراحل قیف فروش</option>
            {Object.entries(STAGE_LABELS_FA).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="gf-persona" className="sr-only">
            پرسونای مشتری
          </label>
          <select
            id="gf-persona"
            value={filters.personaId}
            onChange={(e) => onChange({ ...filters, personaId: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">همه پرسوناهای مشتری</option>
            {Object.values(PERSONA_DEFINITIONS).map((p) => (
              <option key={p.personaId} value={p.personaId}>
                {p.titleFa}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="gf-from" className="text-[11px] text-slate-500 whitespace-nowrap">
            از تاریخ:
          </label>
          <input
            id="gf-from"
            type="date"
            value={filters.dateFrom}
            onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 font-mono"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="gf-to" className="text-[11px] text-slate-500 whitespace-nowrap">
            تا تاریخ:
          </label>
          <input
            id="gf-to"
            type="date"
            value={filters.dateTo}
            onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 font-mono"
          />
        </div>
      </div>
    </section>
  );
};
