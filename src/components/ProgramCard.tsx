import React from 'react';
import { Stethoscope, Settings } from 'lucide-react';
import { ProgramConfig } from '../types';
import { DAY_NAMES_TR } from '../data/initialData';

interface ProgramCardProps {
  config: ProgramConfig;
  onOpenSettings: () => void;
  isParentAuthenticated?: boolean;
}

export const ProgramCard: React.FC<ProgramCardProps> = ({
  config,
  onOpenSettings,
  isParentAuthenticated = false,
}) => {
  // Helper to format days range
  const formatDays = (days: number[]) => {
    if (days.length === 0) return 'Yok';
    if (days.length === 1) return DAY_NAMES_TR[days[0]];
    const sorted = [...days].sort((a, b) => a - b);
    const names = sorted.map((d) => DAY_NAMES_TR[d]);
    return `${names[0]} - ${names[names.length - 1]}`;
  };

  // Calculate hours
  const raporluTemplates = config.templates.filter((t) => t.type === 'raporlu');
  const ozelTemplates = config.templates.filter((t) => t.type === 'ozel');

  const raporluHoursWeekly = raporluTemplates.reduce((acc, t) => acc + t.durationMinutes / 60, 0);
  const ozelHoursWeekly = ozelTemplates.reduce((acc, t) => acc + t.durationMinutes / 60, 0);
  const totalWeeklyHours = raporluHoursWeekly + ozelHoursWeekly;
  // 3.333333 saat yerine "3 saat 20 dk" gibi okunur gösterim
  const formatHours = (hours: number) => {
    const totalMin = Math.round(hours * 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h === 0) return `${m} dk`;
    return m === 0 ? `${h} saat` : `${h} saat ${m} dk`;
  };

  const raporluDaysText = raporluTemplates
    .map((t) => `${DAY_NAMES_TR[t.dayOfWeek]} ${t.startTime}`)
    .join(' ve ');

  const ozelDaysText = `${formatHours(ozelHoursWeekly)}/hafta (${ozelTemplates.length} seans)`;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800 p-4 sm:p-5 mb-4 sm:mb-6 transition-all max-w-full overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800 gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
            <Stethoscope className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-widest truncate">
              Rehabilitasyon Programı
            </h2>
            <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {config.childName}'in Çalışma Düzeni
            </div>
          </div>
        </div>

        {isParentAuthenticated && (
          <button
            onClick={onOpenSettings}
            className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white flex items-center justify-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 py-2 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 transition cursor-pointer shrink-0 shadow-2xs"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Programı Düzenle</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
        {/* Left column */}
        <div className="space-y-2 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 rounded-xl border-l-4 border-blue-500">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-medium text-slate-500 dark:text-slate-400">Çalışma Günleri:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{formatDays(config.workingDays)}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-medium text-slate-500 dark:text-slate-400">Tatil Günleri:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{formatDays(config.offDays)}</span>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
            <span className="font-bold text-slate-700 dark:text-slate-300">Toplam Haftalık Saat:</span>
            <span className="font-extrabold text-blue-600 dark:text-blue-400">{formatHours(totalWeeklyHours)}</span>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-2 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 rounded-xl border-l-4 border-emerald-500">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="font-medium text-slate-500 dark:text-slate-400 shrink-0">Raporlu Seanslar:</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-bold break-words">
              8 saat/ay ({raporluDaysText || 'Belirtilmedi'})
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="font-medium text-slate-500 dark:text-slate-400 shrink-0">Özel Ücretli Seanslar:</span>
            <span className="text-blue-700 dark:text-blue-400 font-bold break-words">{ozelDaysText}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
