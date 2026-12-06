import React from 'react';
import { X, FileSpreadsheet, MessageSquare, UserCheck, AlertCircle } from 'lucide-react';
import { CanonicalRecord } from '../lib/analytics/types';
import {
  PAYMENT_LABELS_FA,
  PERSONA_DEFINITIONS,
  SERVICE_LABELS_FA,
  STAGE_LABELS_FA,
} from '../lib/analytics/metricsEngine';

interface EvidenceDrawerProps {
  record: CanonicalRecord | null;
  onClose: () => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({ record, onClose }) => {
  if (!record) return null;

  const persona = PERSONA_DEFINITIONS[record.personaId];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-drawer-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl border-r border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 id="evidence-drawer-title" className="text-base font-bold text-slate-900 truncate">
              جزئیات سند و ردیابی شواهد ({record.recordId})
            </h2>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {record.personKey} · {record.spreadsheetName} / {record.tabName} · ردیف {record.rowNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره شواهد"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Canonical Classification Summary */}
          <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-blue-700" />
              خلاصه نرمال‌سازی (بدون نمایش PII)
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-500">تاریخ ثبت / مرحله</dt>
                <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                  {record.normalizedDate || 'ثبت‌نشده'} ({record.dateValidity === 'valid' ? 'معتبر' : record.dateValidity === 'missing' ? 'خالی' : 'نامعتبر'})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">دوره تاریخی</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{record.periodLabel}</dd>
              </div>
              <div>
                <dt className="text-slate-500">سرویس استاندارد</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{SERVICE_LABELS_FA[record.canonicalService]}</dd>
              </div>
              <div>
                <dt className="text-slate-500">بخش / فرم مبدا</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{record.sectionName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">مرحله قیف فروش</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {STAGE_LABELS_FA[record.canonicalStage]} (مقدار خام: {record.rawStatus})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">وضعیت پرداخت</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {PAYMENT_LABELS_FA[record.paymentStatus]}
                  {record.paymentAmountNumeric !== null ? ` — ${record.paymentAmountNumeric.toLocaleString('fa-IR')}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">پرسونای اختصاص‌یافته</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{persona?.titleFa || record.personaId}</dd>
              </div>
              <div>
                <dt className="text-slate-500">تکرار هویت در کل CRMها</dt>
                <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                  {record.duplicateGroupSize} رکورد ({record.matchConfidence})
                </dd>
              </div>
            </dl>
          </section>

          {/* Layer 1: Customer Written Statements */}
          <section>
            <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-emerald-700" />
              لایه ۱: اظهارات مستقیم مشتری در فرم (Internal CRM — Customer Text)
            </h3>
            {record.customerStatements.length === 0 ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded-lg p-3">
                متن مستقیمی از سوی مشتری در این ردیف ثبت نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {record.customerStatements.map((s, idx) => (
                  <div key={idx} className="p-3">
                    <div className="text-xs font-medium text-slate-500">{s.field}</div>
                    <div className="mt-1 text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">{s.text}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Layer 2: Internal GoalEarn Team Notes & Google Sheets Comments */}
          <section>
            <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-amber-700" />
              لایه ۲: یادداشت‌های داخلی تیم و کامنت‌های Google Sheets (Internal Team Only)
            </h3>
            {record.internalNotes.length === 0 && record.linkedComments.length === 0 ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded-lg p-3">
                یادداشت داخلی یا کامنت متصل به این ردیف ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {record.internalNotes.map((n, idx) => (
                  <div key={`note-${idx}`} className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                    <div className="text-xs font-medium text-amber-900">{n.field}</div>
                    <div className="mt-1 text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">{n.text}</div>
                  </div>
                ))}
                {record.linkedComments.map((c) => (
                  <div key={c.commentId} className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                    <div className="flex items-center justify-between text-xs text-blue-900">
                      <span>کامنت شیت ({c.cellRef || `ردیف ${c.rowNumber}`}) · نویسنده: {c.author}</span>
                      <span>{c.resolved ? 'حل‌شده' : 'باز'}</span>
                    </div>
                    <div className="mt-1 text-sm text-slate-900 whitespace-pre-wrap">{c.content}</div>
                    {c.replies.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-blue-200 space-y-1">
                        {c.replies.map((rep, rIdx) => (
                          <div key={rIdx} className="text-xs text-slate-700">
                            <span className="font-semibold">{rep.author}:</span> {rep.content}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Detected Need & Objection Tags */}
          <section>
            <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-slate-600" />
              برچسب‌های نیاز و موانع شناسایی‌شده (طبقه‌بندی خودکار چندبرچسبی)
            </h3>
            <div className="rounded-lg border border-slate-200 p-3 space-y-2 text-xs">
              <div>
                <span className="text-slate-500">نیازها: </span>
                <span className="text-slate-900 font-medium">
                  {record.detectedNeeds.length > 0 ? record.detectedNeeds.join(' · ') : 'مورد مشخصی استخراج نشد'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">موانع / اعتراضات: </span>
                <span className="text-slate-900 font-medium">
                  {record.detectedObjections.length > 0 ? record.detectedObjections.join(' · ') : 'مورد مشخصی ثبت نشده'}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
