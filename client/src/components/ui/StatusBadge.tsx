import React from 'react';
import { humanizeEnum } from '../../lib/format';

const STATUS_STYLES: Record<string, string> = {
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PAID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  FINALIZED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  IN_STOCK: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  ACTIVE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CONFIRMED: 'bg-teal-50 text-teal-800 border-teal-200',
  SCHEDULED: 'bg-sky-50 text-sky-800 border-sky-200',
  PLANNED: 'bg-sky-50 text-sky-800 border-sky-200',
  CHECKED_IN: 'bg-amber-50 text-amber-800 border-amber-200',
  WAITING: 'bg-amber-100 text-amber-900 border-amber-300',
  PARTIAL: 'bg-amber-50 text-amber-800 border-amber-200',
  LOW_STOCK: 'bg-amber-50 text-amber-800 border-amber-200',
  DRAFT: 'bg-stone-100 text-stone-700 border-stone-300',
  WITH_DOCTOR: 'bg-[#164B36] text-white border-[#164B36]',
  IN_PROGRESS: 'bg-[#245B43] text-white border-[#245B43]',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  NO_SHOW: 'bg-rose-50 text-rose-700 border-rose-200',
  MISSED: 'bg-rose-50 text-rose-700 border-rose-200',
  UNPAID: 'bg-red-50 text-red-700 border-red-200',
  OUT_OF_STOCK: 'bg-red-100 text-red-800 border-red-300',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const cls =
    STATUS_STYLES[status] || 'bg-[#F8F5EC] text-[#80664A] border-[#E5DEC9]';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cls}`}
    >
      {humanizeEnum(status)}
    </span>
  );
};
