import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface DashboardCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'forest' | 'gold' | 'earth' | 'sage';
  onClick?: () => void;
}

export const DashboardCard: React.FC<DashboardCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'forest',
  onClick,
}) => {
  const iconBg =
    accent === 'gold'
      ? 'bg-[#C5A45B]/15 text-[#80664A]'
      : accent === 'earth'
        ? 'bg-[#80664A]/15 text-[#80664A]'
        : accent === 'sage'
          ? 'bg-[#A8B99B]/25 text-[#164B36]'
          : 'bg-[#164B36]/10 text-[#164B36]';

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-[#E5DEC9] shadow-sm transition-all duration-200 hover:shadow-md hover:border-[#A8B99B] ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#80664A]">{title}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#164B36] tracking-tight">
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-[#5B6B62]">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-xl ${iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};
