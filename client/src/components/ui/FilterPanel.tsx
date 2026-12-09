import React from 'react';
import { Filter } from 'lucide-react';

export const FilterPanel: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => {
  return (
    <div
      className={`bg-white rounded-2xl border border-[#E5DEC9] p-4 shadow-sm flex flex-wrap items-end gap-3 ${className}`}
    >
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#80664A] mr-2 self-center">
        <Filter className="w-3.5 h-3.5" />
        Filters
      </div>
      {children}
    </div>
  );
};
