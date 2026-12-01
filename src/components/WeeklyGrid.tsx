import React from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, CheckCircle2, XCircle, Clock, Stethoscope, Banknote, RotateCcw } from 'lucide-react';
import { CalendarGridDay, isCanceledOrRescheduled, getStatusReasonLabel } from '../utils/dateUtils';
import { DaySession, AttendanceStatus } from '../types';
import { MONTH_NAMES_TR, getTherapyIcon } from '../data/initialData';

interface WeeklyGridProps {
  weekDays: CalendarGridDay[];
  currentWeekReferenceDate: Date;
  onChangeWeek: (deltaWeeks: number) => void;
  onGoToCurrentWeek: () => void;
  onSelectDay: (day: CalendarGridDay) => void;
  onQuickUpdateSessionStatus?: (dateStr: string, sessionId: string, newStatus: AttendanceStatus) => void;
  isParentAuthenticated?: boolean;
}

const WEEKDAY_HEADERS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export const WeeklyGrid: React.FC<WeeklyGridProps> = ({
  weekDays,
  onChangeWeek,
  onGoToCurrentWeek,
  onSelectDay,
  isParentAuthenticated = false,
}) => {
  if (!weekDays || weekDays.length === 0) return null;

  const firstDay = weekDays[0];
  const lastDay = weekDays[weekDays.length - 1];

  const startDateText = `${firstDay.date.getDate()} ${MONTH_NAMES_TR[firstDay.date.getMonth()]}`;
  const endDateText = `${lastDay.date.getDate()} ${MONTH_NAMES_TR[lastDay.date.getMonth()]} ${lastDay.date.getFullYear()}`;

  return (
    <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-3 sm:p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
      {/* Week Navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] sm:text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">
              Haftalık Takvim Görünümü
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {startDateText} — {endDateText}
            </h2>
          </div>
        </div>

        {/* Navigation buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => onChangeWeek(-1)}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200 transition cursor-pointer"
              title="Önceki Hafta"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              Hafta Değiştir
            </span>
            <button
              onClick={() => onChangeWeek(1)}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200 transition cursor-pointer"
              title="Sonraki Hafta"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={onGoToCurrentWeek}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
          >
            Bu Hafta
          </button>
        </div>
      </div>

      {/* Weekly Calendar Grid Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1.5 sm:p-4 shadow-xs overflow-hidden w-full max-w-full">
        {/* Grid Headers */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 sm:mb-2 text-center w-full">
          {WEEKDAY_HEADERS.map((header) => (
            <div
              key={header}
              className="text-slate-400 dark:text-slate-500 font-bold text-[10px] sm:text-xs uppercase tracking-wider py-1 truncate"
            >
              {header}
            </div>
          ))}
        </div>

        {/* 7 Columns Grid Body (Identical to Monthly Grid) */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 w-full">
          {weekDays.map((cell) => {
            const isOff = cell.isOffDay;
            const isToday = cell.isToday;

            return (
              <div
                key={cell.dateStr}
                onClick={() => {
                  if (isParentAuthenticated) {
                    onSelectDay(cell);
                  }
                }}
                className={`min-h-[110px] sm:min-h-[160px] p-1 sm:p-2 rounded-xl border transition-all relative flex flex-col justify-between min-w-0 w-full overflow-hidden ${
                  isParentAuthenticated
                    ? 'cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:bg-white dark:hover:bg-slate-800'
                    : 'cursor-default'
                } ${
                  isToday
                    ? 'border-2 border-blue-600 bg-blue-50/20 dark:bg-blue-950/30 shadow-2xs'
                    : 'bg-slate-50/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80'
                }`}
              >
                {/* Day Header */}
                <div className="flex items-center justify-between mb-1 min-w-0">
                  <span
                    className={`text-[11px] sm:text-sm font-black ${
                      isToday
                        ? 'text-blue-600 dark:text-blue-400 font-black'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {cell.dayNumber} {MONTH_NAMES_TR[cell.date.getMonth()].slice(0, 3)}
                  </span>

                  {isToday && (
                    <>
                      <span className="hidden sm:inline-block text-[9px] sm:text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/60 px-1.5 py-0.5 rounded leading-none">
                        Bugün
                      </span>
                      <span className="sm:hidden w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" title="Bugün" />
                    </>
                  )}
                </div>

                {/* Day Contents / Sessions */}
                <div className="space-y-1 flex-1 flex flex-col justify-start min-w-0 w-full pt-1">
                  {isOff ? (
                    <div className="my-auto min-w-0 w-full">
                      <span className="inline-block w-full text-center bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-[9px] sm:text-xs font-semibold py-1 px-1 rounded truncate leading-tight">
                        {cell.isCustomOffReason || 'Kapalı'}
                      </span>
                    </div>
                  ) : cell.sessions.length > 0 ? (
                    <div className="space-y-1 min-w-0 w-full">
                      {cell.sessions.map((s) => (
                        <WeeklySessionChip key={s.id} session={s} isToday={isToday} />
                      ))}
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-[10px] text-slate-400 dark:text-slate-500 text-center">
                      Ders yok
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const WeeklySessionChip: React.FC<{ session: DaySession; isToday?: boolean }> = ({ session, isToday }) => {
  const isNotAttended = isCanceledOrRescheduled(session.status);
  const reasonInfo = getStatusReasonLabel(session.status);

  const isMakeup =
    session.type === 'telafi' ||
    !!session.isMakeupForSessionId ||
    !!session.originalDateStr ||
    (!!session.note && session.note.toLowerCase().includes('telafi'));
  const isRaporlu = session.type === 'raporlu' && !isMakeup;

  let isActiveNow = false;
  let isUpcomingSoon = false;

  if (isToday && !isNotAttended && session.status !== 'gelmedi') {
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const [h, m] = session.time.split(':').map((num) => parseInt(num, 10));
    const startMins = h * 60 + (m || 0);
    const endMins = startMins + (session.durationMinutes || 60);

    isActiveNow = currentMins >= startMins && currentMins < endMins;
    isUpcomingSoon = currentMins < startMins && startMins - currentMins <= 120;
  }

  // Type Indicator: Icon, Label, and Type Badge
  let typeIcon = null;
  let typeLabel = 'Özel';
  let typeShort = 'Ö';
  let typeBadgeClass = 'bg-blue-200/90 text-blue-900 dark:bg-blue-900/90 dark:text-blue-200';

  if (isMakeup) {
    typeIcon = <RotateCcw className="w-3 h-3 text-purple-700 dark:text-purple-300 shrink-0" />;
    typeLabel = 'Telafi';
    typeShort = 'T';
    typeBadgeClass = 'bg-purple-200/90 text-purple-900 dark:bg-purple-900/90 dark:text-purple-200';
  } else if (isRaporlu) {
    typeIcon = <Stethoscope className="w-3 h-3 text-emerald-700 dark:text-emerald-300 shrink-0" />;
    typeLabel = 'Raporlu';
    typeShort = 'R';
    typeBadgeClass = 'bg-emerald-200/90 text-emerald-900 dark:bg-emerald-900/90 dark:text-emerald-200';
  } else {
    typeIcon = <Banknote className="w-3 h-3 text-blue-700 dark:text-blue-300 shrink-0" />;
    typeLabel = 'Özel';
    typeShort = 'Ö';
    typeBadgeClass = 'bg-blue-200/90 text-blue-900 dark:bg-blue-900/90 dark:text-blue-200';
  }

  let statusBadge = null;
  if (isNotAttended) {
    statusBadge = (
      <span
        className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 flex items-center gap-1 ml-auto"
        title={`Gidilmedi / Yapılmadı: ${reasonInfo.label}${session.isMakeupResolved ? ' (Telafisi Alındı/Ertelendi)' : ''}`}
      >
        <span>{reasonInfo.icon}</span>
        <span>{reasonInfo.shortLabel}</span>
        {session.isMakeupResolved && (
          <span className="ml-1 px-1 bg-purple-600 text-white rounded text-[8px] font-black uppercase">Taşındı</span>
        )}
      </span>
    );
  } else if (isActiveNow) {
    statusBadge = (
      <span className="relative flex h-2 w-2 shrink-0 ml-auto" title="Ders şu an devam ediyor">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
      </span>
    );
  } else if (session.status === 'katildi') {
    statusBadge = <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0 ml-auto" />;
  } else if (isUpcomingSoon) {
    statusBadge = <Clock className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0 ml-auto animate-pulse" />;
  }

  // Vivid & Distinct Backgrounds and Borders per Session Type
  let themeClass = '';
  if (isNotAttended) {
    if (session.status === 'ogretmen_izin') {
      themeClass = 'bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-950 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 border-l-4 border-l-indigo-500 opacity-85';
    } else if (session.status === 'kar_tatili') {
      themeClass = 'bg-sky-50/90 dark:bg-sky-950/50 text-sky-950 dark:text-sky-200 border border-sky-200 dark:border-sky-800 border-l-4 border-l-sky-500 opacity-85';
    } else if (session.status === 'ertelendi') {
      themeClass = 'bg-orange-50/90 dark:bg-orange-950/50 text-orange-950 dark:text-orange-200 border border-orange-200 dark:border-orange-800 border-l-4 border-l-orange-500 opacity-85';
    } else if (session.status === 'hastalik') {
      themeClass = 'bg-purple-50/90 dark:bg-purple-950/50 text-purple-950 dark:text-purple-200 border border-purple-200 dark:border-purple-800 border-l-4 border-l-purple-500 opacity-85';
    } else if (session.status === 'veli_izin') {
      themeClass = 'bg-amber-50/90 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200 border border-amber-200 dark:border-amber-800 border-l-4 border-l-amber-500 opacity-85';
    } else if (session.status === 'kurum_kapali') {
      themeClass = 'bg-rose-50/90 dark:bg-rose-950/50 text-rose-950 dark:text-rose-200 border border-rose-200 dark:border-rose-800 border-l-4 border-l-rose-500 opacity-85';
    } else {
      themeClass = 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 line-through border border-slate-200 dark:border-slate-700 border-l-4 border-l-slate-400 opacity-75';
    }
  } else if (isActiveNow) {
    themeClass =
      'bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-100 font-extrabold border border-amber-300 dark:border-amber-700 border-l-4 border-l-amber-500 ring-2 ring-amber-400 shadow-md animate-pulse';
  } else if (isMakeup) {
    themeClass =
      'bg-purple-100/95 dark:bg-purple-950/90 text-purple-950 dark:text-purple-100 border border-purple-300 dark:border-purple-700/80 border-l-4 border-l-purple-600 shadow-xs font-bold';
  } else if (isRaporlu) {
    themeClass =
      'bg-emerald-100/95 dark:bg-emerald-950/90 text-emerald-950 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-700/80 border-l-4 border-l-emerald-600 shadow-xs font-bold';
  } else {
    // Özel
    themeClass =
      'bg-blue-100/95 dark:bg-blue-950/90 text-blue-950 dark:text-blue-100 border border-blue-300 dark:border-blue-700/80 border-l-4 border-l-blue-600 shadow-xs font-bold';
  }

  return (
    <div
      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs min-w-0 w-full overflow-hidden transition-all ${themeClass}`}
      title={`${session.time} - ${typeLabel} (${session.therapyType || 'Genel'})${
        isNotAttended ? ` [${reasonInfo.label}]` : ''
      }${isActiveNow ? ' (DERS ŞU AN DEVAM EDİYOR)' : ''}`}
    >
      {/* Session Type Indicator Icon */}
      <span className="shrink-0 flex items-center justify-center">
        {typeIcon}
      </span>

      {/* Time */}
      <span className={`font-extrabold text-xs shrink-0 tracking-tight ${isNotAttended ? 'line-through opacity-75' : ''}`}>{session.time}</span>

      {/* Therapy Category Icon */}
      {session.therapyType && (
        <span className="text-xs shrink-0 leading-none" role="img" aria-label="terapi-ikonu">
          {getTherapyIcon(session.therapyType)}
        </span>
      )}

      {/* Label */}
      <span className={`truncate hidden sm:inline min-w-0 text-xs font-semibold ${isNotAttended ? 'line-through' : ''}`}>
        {session.therapyType || typeLabel}
      </span>

      {/* Short Type Indicator Badge */}
      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase shrink-0 ${typeBadgeClass}`}>
        {typeLabel}
      </span>

      {statusBadge}
    </div>
  );
};
