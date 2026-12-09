import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalIcon } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { formatDate, humanizeEnum } from '../../lib/format';

interface CalendarAppointment {
  id: string;
  appointmentCode: string;
  tokenNumber?: number | null;
  appointmentDate: string;
  timeSlot: string;
  appointmentType: string;
  reasonForVisit: string;
  status: string;
  patient: { id: string; patientCode: string; fullName: string; phone: string };
  doctor: { id: string; fullName: string };
}

interface AppointmentCalendarProps {
  appointments: CalendarAppointment[];
  onSelectAppointment?: (apt: CalendarAppointment) => void;
}

export const AppointmentCalendar: React.FC<AppointmentCalendarProps> = ({
  appointments,
  onSelectAppointment,
}) => {
  const [view, setView] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const anchorStr = anchorDate.toISOString().slice(0, 10);

  const shiftDate = (delta: number) => {
    const next = new Date(anchorDate);
    if (view === 'daily') next.setDate(next.getDate() + delta);
    else if (view === 'weekly') next.setDate(next.getDate() + delta * 7);
    else next.setMonth(next.getMonth() + delta);
    setAnchorDate(next);
  };

  const weekDays = useMemo(() => {
    const d = new Date(anchorDate);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + i);
      return dt;
    });
  }, [anchorDate]);

  const monthGrid = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = firstDay.getDay();
    const cells: Array<Date | null> = Array.from({ length: startOffset }, () => null);
    for (let d = 1; d <= lastDay.getDate(); d++) {
      cells.push(new Date(year, month, d));
    }
    return cells;
  }, [anchorDate]);

  const byDate = useMemo(() => {
    const map: Record<string, CalendarAppointment[]> = {};
    for (const apt of appointments) {
      const k = apt.appointmentDate.slice(0, 10);
      if (!map[k]) map[k] = [];
      map[k].push(apt);
    }
    return map;
  }, [appointments]);

  return (
    <div className="bg-white rounded-2xl border border-[#E5DEC9] shadow-sm overflow-hidden">
      <div className="p-4 bg-[#F8F5EC] border-b border-[#E5DEC9] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            className="p-2 rounded-xl bg-white border border-[#E5DEC9] hover:border-[#245B43]"
          >
            <ChevronLeft className="w-4 h-4 text-[#164B36]" />
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(new Date())}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#E5DEC9] text-xs font-bold text-[#164B36]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            className="p-2 rounded-xl bg-white border border-[#E5DEC9] hover:border-[#245B43]"
          >
            <ChevronRight className="w-4 h-4 text-[#164B36]" />
          </button>
          <span className="ml-2 font-display text-lg font-bold text-[#164B36] flex items-center gap-1.5">
            <CalIcon className="w-4 h-4 text-[#C5A45B]" />
            {view === 'monthly'
              ? anchorDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
              : formatDate(anchorDate)}
          </span>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-[#E5DEC9] p-1">
          {(['daily', 'weekly', 'monthly'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${
                view === v ? 'bg-[#164B36] text-white' : 'text-[#80664A] hover:text-[#164B36]'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {view === 'daily' && (
        <div className="p-4 space-y-2.5">
          {(byDate[anchorStr] || []).length === 0 ? (
            <p className="text-sm text-[#80664A] py-8 text-center">
              No appointments scheduled for {formatDate(anchorDate)}.
            </p>
          ) : (
            (byDate[anchorStr] || []).map((apt) => (
              <div
                key={apt.id}
                onClick={() => onSelectAppointment?.(apt)}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E5DEC9] hover:bg-[#F8F5EC] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="px-3 py-1.5 rounded-xl bg-[#164B36] text-white text-xs font-bold">
                    {apt.timeSlot}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#164B36]">
                      {apt.patient.fullName}{' '}
                      <span className="text-xs font-normal text-[#80664A]">
                        ({apt.patient.patientCode})
                      </span>
                    </div>
                    <div className="text-xs text-[#5B6B62]">
                      {apt.doctor.fullName} • {humanizeEnum(apt.appointmentType)} • {apt.reasonForVisit}
                    </div>
                  </div>
                </div>
                <StatusBadge status={apt.status} />
              </div>
            ))
          )}
        </div>
      )}

      {view === 'weekly' && (
        <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-[#E5DEC9]">
          {weekDays.map((day) => {
            const key = day.toISOString().slice(0, 10);
            const items = byDate[key] || [];
            return (
              <div key={key} className="p-3 min-h-[200px]">
                <div className="text-xs font-bold text-[#164B36] pb-2 border-b border-[#F0ECE0] mb-2">
                  {day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                </div>
                <div className="space-y-1.5">
                  {items.map((apt) => (
                    <div
                      key={apt.id}
                      onClick={() => onSelectAppointment?.(apt)}
                      className="p-2 rounded-lg bg-[#F8F5EC] hover:bg-[#EDE7D5] cursor-pointer text-xs border border-[#E5DEC9]"
                    >
                      <div className="font-bold text-[#164B36]">{apt.timeSlot}</div>
                      <div className="truncate font-medium">{apt.patient.fullName}</div>
                      <div className="text-[10px] text-[#80664A] truncate">{apt.doctor.fullName}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'monthly' && (
        <div className="p-3">
          <div className="grid grid-cols-7 text-center text-xs font-bold text-[#80664A] pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthGrid.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-20 bg-[#F8F5EC]/40 rounded-lg" />;
              const key = cell.toISOString().slice(0, 10);
              const items = byDate[key] || [];
              return (
                <div
                  key={key}
                  onClick={() => {
                    setAnchorDate(cell);
                    setView('daily');
                  }}
                  className="h-20 p-1.5 rounded-lg border border-[#E5DEC9] hover:border-[#164B36] cursor-pointer overflow-hidden bg-white"
                >
                  <div className="text-xs font-bold text-[#164B36]">{cell.getDate()}</div>
                  {items.slice(0, 2).map((apt) => (
                    <div
                      key={apt.id}
                      className="mt-0.5 px-1 py-0.5 rounded bg-[#164B36]/10 text-[#164B36] text-[10px] truncate"
                    >
                      {apt.timeSlot} {apt.patient.fullName}
                    </div>
                  ))}
                  {items.length > 2 && (
                    <div className="text-[10px] text-[#80664A] font-semibold">
                      +{items.length - 2} more
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
