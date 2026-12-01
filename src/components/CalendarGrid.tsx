import React from 'react';
import { CalendarGridDay, isSessionTimePassed, isCanceledOrRescheduled, getStatusReasonLabel } from '../utils/dateUtils';
import { DaySession } from '../types';
import { Stethoscope, Banknote, RotateCcw, CheckCircle2, XCircle, Clock, AlertTriangle, Check, ArrowRight } from 'lucide-react';
import { getTherapyIcon } from '../data/initialData';

interface CalendarGridProps {
  days: CalendarGridDay[];
  onSelectDay: (day: CalendarGridDay) => void;
  isParentAuthenticated?: boolean;
}

const WEEKDAY_HEADERS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const getDayStatusBadge = (cell: CalendarGridDay) => {
  if (cell.isOffDay) return null;
  if (!cell.sessions || cell.sessions.length === 0) return null;

  const total = cell.sessions.length;
  let gelmediCount = 0;
  let katildiCount = 0;
  let canceledCount = 0;
  let bekliyorCount = 0;

  cell.sessions.forEach((s) => {
    const isNotAttended = isCanceledOrRescheduled(s.status);
    const timePassed = isSessionTimePassed(cell.dateStr, s.time, s.durationMinutes || 40);

    if (isNotAttended) {
      canceledCount++;
    } else if (s.status === 'gelmedi' || (timePassed && s.status === 'bekliyor')) {
      gelmediCount++;
    } else if (s.status === 'katildi') {
      katildiCount++;
    } else {
      bekliyorCount++;
    }
  });

  // Priority 1: Has any unexcused missed session -> Red Alert Badge
  if (gelmediCount > 0) {
    return (
      <span
        title={`Uyarı: ${gelmediCount} derse katılım girilmedi / yapılmadı`}
        className="inline-flex items-center justify-center bg-rose-600 text-white p-0.5 rounded-full shadow-2xs animate-pulse shrink-0 ml-auto"
      >
        <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
      </span>
    );
  }

  // Priority 2: All active sessions attended -> Green Check Badge
  const nonCanceled = total - canceledCount;
  if (nonCanceled > 0 && katildiCount === nonCanceled) {
    return (
      <span
        title="Günün tüm dersleri tamamlandı"
        className="inline-flex items-center justify-center bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 p-0.5 rounded-full border border-emerald-300 dark:border-emerald-700 shrink-0 ml-auto"
      >
        <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
      </span>
    );
  }

  // Priority 3: All sessions in the day are excused/canceled/rescheduled
  if (canceledCount === total) {
    return (
      <span
        title="Günün dersleri mazeretli / iptal / ertelendi"
        className="inline-flex items-center justify-center bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 p-0.5 rounded-full border border-slate-300 dark:border-slate-700 shrink-0 ml-auto text-[10px]"
      >
        💤
      </span>
    );
  }

  // Priority 4: Partial completion
  if (katildiCount > 0 && bekliyorCount > 0) {
    return (
      <span
        title={`Kısmi Tamamlandı (${katildiCount}/${total})`}
        className="inline-flex items-center justify-center bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 px-1 py-0.2 rounded-full border border-amber-300 dark:border-amber-700 shrink-0 ml-auto text-[8px] font-black"
      >
        {katildiCount}/{total}
      </span>
    );
  }

  // Priority 5: Pending upcoming sessions -> Clock icon
  if (bekliyorCount > 0) {
    return (
      <span
        title="Ders zamanı bekleniyor"
        className="inline-flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 ml-auto"
      >
        <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
      </span>
    );
  }

  return null;
};

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  days,
  onSelectDay,
  isParentAuthenticated = false,
}) => {
  return (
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

      {/* Grid Body - 7 columns perfectly fitting mobile screen */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2 w-full">
        {days.map((cell) => {
          const isOff = cell.isOffDay;
          const isToday = cell.isToday;
          const isCurrent = cell.isCurrentMonth;

          return (
            <div
              key={cell.dateStr}
              onClick={() => {
                if (isParentAuthenticated) {
                  onSelectDay(cell);
                }
              }}
              className={`min-h-[76px] sm:min-h-[110px] p-1 sm:p-2 rounded-lg border transition-all relative flex flex-col justify-between min-w-0 w-full overflow-hidden ${
                isParentAuthenticated
                  ? 'cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:bg-white dark:hover:bg-slate-800'
                  : 'cursor-default'
              } ${
                isToday
                  ? 'border-2 border-blue-600 bg-blue-50/20 dark:bg-blue-950/30 shadow-2xs'
                  : isCurrent
                  ? 'bg-slate-50/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80'
                  : 'bg-slate-100/40 dark:bg-slate-900/30 border-slate-200/40 dark:border-slate-800/40 opacity-50'
              }`}
            >
              {/* Day Number Header */}
              <div className="flex items-center justify-between mb-0.5 sm:mb-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span
                    className={`text-[10px] sm:text-sm font-bold ${
                      isToday
                        ? 'text-blue-600 dark:text-blue-400 font-black'
                        : isCurrent
                        ? 'text-slate-800 dark:text-slate-200'
                        : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  {isToday && (
                    <>
                      <span className="hidden sm:inline-block text-[9px] sm:text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/60 px-1 py-0.2 sm:px-1.5 sm:py-0.5 rounded leading-none">
                        Bugün
                      </span>
                      <span className="sm:hidden w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" title="Bugün" />
                    </>
                  )}
                </div>

                {/* Day Summary Status Icon Badge */}
                {getDayStatusBadge(cell)}
              </div>

              {/* Day Contents */}
              <div className="space-y-0.5 sm:space-y-1 flex-1 flex flex-col justify-end min-w-0 w-full">
                {isOff ? (
                  <div className="mt-auto min-w-0 w-full">
                    <span className="inline-block w-full text-center bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-[8px] sm:text-xs font-semibold py-0.5 px-0.5 sm:py-1 sm:px-1 rounded truncate leading-tight">
                      {cell.isCustomOffReason || 'Kapalı'}
                    </span>
                  </div>
                ) : cell.sessions.length > 0 ? (
                  <div className="space-y-0.5 sm:space-y-1 min-w-0 w-full">
                    {cell.sessions.map((s) => (
                      <SessionChip key={s.id} session={s} isToday={isToday} dateStr={cell.dateStr} />
                    ))}
                  </div>
                ) : (
                  <div className="h-1 sm:h-4"></div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const SessionChip: React.FC<{ session: DaySession; isToday?: boolean; dateStr?: string }> = ({ session, isToday, dateStr }) => {
  const isNotAttended = isCanceledOrRescheduled(session.status);
  const reasonInfo = getStatusReasonLabel(session.status);

  const isMakeup =
    session.type === 'telafi' ||
    !!session.isMakeupForSessionId ||
    !!session.originalDateStr ||
    (!!session.note && session.note.toLowerCase().includes('telafi'));
  const isRaporlu = session.type === 'raporlu' && !isMakeup;

  const timePassed = dateStr ? isSessionTimePassed(dateStr, session.time, session.durationMinutes || 40) : false;
  const isGelmedi = !isNotAttended && (session.status === 'gelmedi' || (timePassed && session.status === 'bekliyor'));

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
    typeIcon = <RotateCcw className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-purple-700 dark:text-purple-300 shrink-0" />;
    typeLabel = 'Telafi';
    typeShort = 'T';
    typeBadgeClass = 'bg-purple-200/90 text-purple-900 dark:bg-purple-900/90 dark:text-purple-200';
  } else if (isRaporlu) {
    typeIcon = <Stethoscope className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-700 dark:text-emerald-300 shrink-0" />;
    typeLabel = 'Raporlu';
    typeShort = 'R';
    typeBadgeClass = 'bg-emerald-200/90 text-emerald-900 dark:bg-emerald-900/90 dark:text-emerald-200';
  } else {
    typeIcon = <Banknote className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-blue-700 dark:text-blue-300 shrink-0" />;
    typeLabel = 'Özel';
    typeShort = 'Ö';
    typeBadgeClass = 'bg-blue-200/90 text-blue-900 dark:bg-blue-900/90 dark:text-blue-200';
  }

  let statusBadge = null;
  if (isNotAttended) {
    statusBadge = (
      <span
        className="px-1 py-0.2 rounded text-[7.5px] sm:text-[8px] font-bold shrink-0 flex items-center gap-0.5 ml-auto opacity-95"
        title={`Gidilmedi / Yapılmadı: ${reasonInfo.label}${session.isMakeupResolved ? ' (Telafisi Alındı/Ertelendi)' : ''}`}
      >
        <span>{reasonInfo.icon}</span>
        <span className="hidden sm:inline">{reasonInfo.shortLabel}</span>
        {session.isMakeupResolved && (
          <span className="ml-0.5 px-0.5 bg-purple-600 text-white rounded text-[7px] font-black uppercase">Taşındı</span>
        )}
      </span>
    );
  } else if (isGelmedi) {
    statusBadge = (
      <span
        className="px-1 py-0.2 rounded text-[8px] font-black uppercase tracking-wider bg-rose-600 text-white shrink-0 flex items-center gap-0.5 shadow-2xs ml-auto animate-pulse"
        title="Ders saati geçti - Katılım Yaptırılmadı / Gelmedi"
      >
        <AlertTriangle className="w-2.5 h-2.5 text-white" />
        <span className="hidden sm:inline">Gelmedi</span>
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
    statusBadge = (
      <span
        className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[8px] font-black uppercase tracking-wider bg-emerald-600 text-white shrink-0 ml-auto shadow-2xs"
        title="Seans başarıyla tamamlandı (Katıldı)"
      >
        <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
        <span className="hidden sm:inline">Tamamlandı</span>
      </span>
    );
  } else if (isUpcomingSoon) {
    statusBadge = <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-blue-600 dark:text-blue-400 shrink-0 ml-auto animate-pulse" />;
  }

  // Vivid & Distinct Backgrounds and Borders per Session Type
  let themeClass = '';
  if (isNotAttended) {
    if (session.status === 'ogretmen_izin') {
      themeClass = 'bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-950 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 border-l-[3px] sm:border-l-4 border-l-indigo-500 opacity-85';
    } else if (session.status === 'kar_tatili') {
      themeClass = 'bg-sky-50/90 dark:bg-sky-950/50 text-sky-950 dark:text-sky-200 border border-sky-200 dark:border-sky-800 border-l-[3px] sm:border-l-4 border-l-sky-500 opacity-85';
    } else if (session.status === 'ertelendi') {
      themeClass = 'bg-orange-50/90 dark:bg-orange-950/50 text-orange-950 dark:text-orange-200 border border-orange-200 dark:border-orange-800 border-l-[3px] sm:border-l-4 border-l-orange-500 opacity-85';
    } else if (session.status === 'hastalik') {
      themeClass = 'bg-purple-50/90 dark:bg-purple-950/50 text-purple-950 dark:text-purple-200 border border-purple-200 dark:border-purple-800 border-l-[3px] sm:border-l-4 border-l-purple-500 opacity-85';
    } else if (session.status === 'veli_izin') {
      themeClass = 'bg-amber-50/90 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200 border border-amber-200 dark:border-amber-800 border-l-[3px] sm:border-l-4 border-l-amber-500 opacity-85';
    } else if (session.status === 'kurum_kapali') {
      themeClass = 'bg-rose-50/90 dark:bg-rose-950/50 text-rose-950 dark:text-rose-200 border border-rose-200 dark:border-rose-800 border-l-[3px] sm:border-l-4 border-l-rose-500 opacity-85';
    } else {
      themeClass = 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 line-through border border-slate-200 dark:border-slate-700 border-l-[3px] sm:border-l-4 border-l-slate-400 opacity-75';
    }
  } else if (isGelmedi) {
    themeClass =
      'bg-rose-100/95 dark:bg-rose-950/90 text-rose-950 dark:text-rose-100 border-2 border-rose-400 dark:border-rose-700 border-l-[3px] sm:border-l-4 border-l-rose-600 font-extrabold shadow-xs';
  } else if (isActiveNow) {
    themeClass =
      'bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-100 font-extrabold border border-amber-300 dark:border-amber-700 border-l-[3px] sm:border-l-4 border-l-amber-500 ring-2 ring-amber-400 shadow-md animate-pulse';
  } else if (isMakeup) {
    themeClass =
      'bg-purple-100/95 dark:bg-purple-950/90 text-purple-950 dark:text-purple-100 border border-purple-300 dark:border-purple-700/80 border-l-[3px] sm:border-l-4 border-l-purple-600 shadow-xs font-bold';
  } else if (isRaporlu) {
    themeClass =
      'bg-emerald-100/95 dark:bg-emerald-950/90 text-emerald-950 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-700/80 border-l-[3px] sm:border-l-4 border-l-emerald-600 shadow-xs font-bold';
  } else {
    // Özel
    themeClass =
      'bg-blue-100/95 dark:bg-blue-950/90 text-blue-950 dark:text-blue-100 border border-blue-300 dark:border-blue-700/80 border-l-[3px] sm:border-l-4 border-l-blue-600 shadow-xs font-bold';
  }

  return (
    <div
      className={`flex items-center gap-0.5 sm:gap-1 px-1 py-0.5 sm:px-1.5 sm:py-1 rounded-md text-[9px] sm:text-xs min-w-0 w-full overflow-hidden transition-all ${themeClass}`}
      title={`${session.time} - ${typeLabel} (${session.therapyType || 'Genel'})${
        isNotAttended ? ` [${reasonInfo.label}]` : ''
      }${isActiveNow ? ' (DERS ŞU AN DEVAM EDİYOR)' : ''}`}
    >
      {/* Session Type Indicator Icon */}
      <span className="shrink-0 flex items-center justify-center">
        {typeIcon}
      </span>

      {/* Time */}
      <span className={`font-extrabold text-[9px] sm:text-xs shrink-0 tracking-tight ${isNotAttended ? 'line-through opacity-75' : ''}`}>
        {session.time}
      </span>

      {/* Therapy Category Icon */}
      {session.therapyType && (
        <span className="text-[10px] sm:text-xs shrink-0 leading-none" role="img" aria-label="terapi-ikonu">
          {getTherapyIcon(session.therapyType)}
        </span>
      )}

      {/* Desktop/Tablet Label */}
      <span className={`truncate hidden md:inline min-w-0 text-[10px] font-semibold opacity-90 ${isNotAttended ? 'line-through' : ''}`}>
        {session.therapyType || typeLabel}
      </span>

      {/* Short Type Indicator Badge for small screens */}
      <span className={`hidden sm:inline-block md:hidden px-1 py-0.2 rounded text-[8px] font-black uppercase shrink-0 ${typeBadgeClass}`}>
        {typeLabel}
      </span>
      <span className={`sm:hidden px-0.5 py-0.2 rounded text-[7.5px] font-black uppercase shrink-0 ${typeBadgeClass}`}>
        {typeShort}
      </span>

      {statusBadge}
    </div>
  );
};
