import React, { useState, useMemo } from 'react';
import { X, PieChart, CheckCircle2, AlertTriangle, RefreshCw, XCircle, Clock, Calendar, BarChart2, TrendingUp, Award } from 'lucide-react';
import { ProgramConfig, DayOverride, AttendanceStatus } from '../types';
import { getSessionsForDate, formatDateKey, isSessionTimePassed } from '../utils/dateUtils';
import { MONTH_NAMES_TR, DEFAULT_THERAPY_CATEGORIES, getTherapyIcon } from '../data/initialData';

interface AttendanceStatsModalProps {
  config: ProgramConfig;
  overrides: Record<string, DayOverride>;
  currentYear: number;
  currentMonth: number; // 0-indexed
  onClose: () => void;
}

interface MonthlyStatsData {
  totalSessions: number;
  katildi: number;
  gelmedi: number;
  iptal: number;
  hastalik: number;
  karTatili: number;
  bekliyor: number;
  telafi: number;
  attendanceRate: number;
  therapyBreakdown: Record<string, { total: number; katildi: number }>;
}

export const AttendanceStatsModal: React.FC<AttendanceStatsModalProps> = ({
  config,
  overrides,
  currentYear,
  currentMonth,
  onClose,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  // Compute monthly stats
  const stats: MonthlyStatsData = useMemo(() => {
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

    let totalSessions = 0;
    let katildi = 0;
    let gelmedi = 0;
    let iptal = 0;
    let hastalik = 0;
    let karTatili = 0;
    let bekliyor = 0;
    let telafi = 0;

    const therapyBreakdown: Record<string, { total: number; katildi: number }> = {};

    DEFAULT_THERAPY_CATEGORIES.forEach((cat) => {
      therapyBreakdown[cat.name] = { total: 0, katildi: 0 };
    });

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(selectedYear, selectedMonth, day);
      const dateStr = formatDateKey(dateObj);
      const dayData = getSessionsForDate(dateObj, config, overrides);

      if (!dayData.isOffDay && dayData.sessions.length > 0) {
        dayData.sessions.forEach((s) => {
          totalSessions++;
          const therapy = s.therapyType || 'Özel Eğitim';
          if (!therapyBreakdown[therapy]) {
            therapyBreakdown[therapy] = { total: 0, katildi: 0 };
          }
          therapyBreakdown[therapy].total++;

          const timePassed = isSessionTimePassed(dateStr, s.time, s.durationMinutes || 40);

          if (s.status === 'katildi') {
            katildi++;
            therapyBreakdown[therapy].katildi++;
          } else if (s.status === 'gelmedi' || (timePassed && s.status === 'bekliyor')) {
            gelmedi++;
          } else if (s.status === 'iptal') {
            iptal++;
          } else if (s.status === 'hastalik') {
            hastalik++;
          } else if (s.status === 'kar_tatili') {
            karTatili++;
          } else if (s.status === 'telafi' || s.isMakeupForSessionId || s.type === 'telafi') {
            telafi++;
          } else {
            bekliyor++;
          }
        });
      }
    }

    const attendanceRate = totalSessions > 0 ? Math.round((katildi / totalSessions) * 100) : 0;

    return {
      totalSessions,
      katildi,
      gelmedi,
      iptal,
      hastalik,
      karTatili,
      bekliyor,
      telafi,
      attendanceRate,
      therapyBreakdown,
    };
  }, [config, overrides, selectedMonth, selectedYear]);

  return (
    <div className="sheet-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-200">
      <div className="sheet-panel bg-white dark:bg-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Header */}
        <div className="bg-blue-600 text-white p-4 flex items-center justify-between border-b border-blue-700">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-white/20 rounded-xl text-white shrink-0">
              <PieChart className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase text-blue-200 tracking-wider">
                Katılım & Devamlılık Analizi
              </div>
              <h3 className="font-extrabold text-base sm:text-lg flex items-center gap-2 truncate">
                <span>{MONTH_NAMES_TR[selectedMonth]} {selectedYear} İstatistikleri</span>
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-blue-700 rounded-lg text-blue-100 hover:text-white transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Ay Seçimi:</span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
            >
              {MONTH_NAMES_TR.map((monthName, idx) => (
                <option key={monthName} value={idx}>
                  {monthName}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
            >
              {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Main Attendance Rate Progress Card */}
          <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white p-4 sm:p-5 rounded-2xl shadow-md relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left z-10">
              <div className="flex items-center justify-center sm:justify-start gap-1.5 text-blue-100 text-xs font-bold uppercase tracking-wider">
                <Award className="w-4 h-4 text-amber-300" />
                <span>Genel Seans Devamlılık Başarısı</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black">
                %{stats.attendanceRate} Katılım
              </div>
              <p className="text-xs text-blue-100">
                {stats.katildi} / {stats.totalSessions} seans başarıyla tamamlandı.
              </p>
            </div>

            {/* Attendance Score Gauge */}
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center bg-white/10 rounded-full border-4 border-white/30 shrink-0 z-10">
              <span className="text-xl sm:text-2xl font-black text-white">
                %{stats.attendanceRate}
              </span>
            </div>
          </div>

          {/* Quick Stat Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {/* Katıldı */}
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-3 rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                <span>Katıldı</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-xl font-black text-emerald-900 dark:text-emerald-100 mt-2">
                {stats.katildi} <span className="text-xs font-normal text-emerald-700 dark:text-emerald-300">Seans</span>
              </div>
            </div>

            {/* Gelmedi */}
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 p-3 rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-rose-800 dark:text-rose-300 text-xs font-bold">
                <span>Gelmedi</span>
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="text-xl font-black text-rose-900 dark:text-rose-100 mt-2">
                {stats.gelmedi} <span className="text-xs font-normal text-rose-700 dark:text-rose-300">Seans</span>
              </div>
            </div>

            {/* İptal */}
            <div className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 text-xs font-bold">
                <span>İptal Edildi</span>
                <XCircle className="w-4 h-4 text-slate-500" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-slate-100 mt-2">
                {stats.iptal} <span className="text-xs font-normal text-slate-500">Seans</span>
              </div>
            </div>

            {/* İzinli / Hastalık */}
            <div className="bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 p-3 rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-purple-800 dark:text-purple-300 text-xs font-bold">
                <span>Hastalık</span>
                <span className="text-sm">🤒</span>
              </div>
              <div className="text-xl font-black text-purple-900 dark:text-purple-100 mt-2">
                {stats.hastalik} <span className="text-xs font-normal text-purple-700 dark:text-purple-300">Seans</span>
              </div>
            </div>

            {/* Kar Tatili */}
            <div className="bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 p-3 rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-sky-800 dark:text-sky-300 text-xs font-bold">
                <span>Kar Tatili</span>
                <span className="text-sm">❄️</span>
              </div>
              <div className="text-xl font-black text-sky-900 dark:text-sky-100 mt-2">
                {stats.karTatili} <span className="text-xs font-normal text-sky-700 dark:text-sky-300">Seans</span>
              </div>
            </div>
          </div>

          {/* Breakdown By Therapy Type */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1.5">
              <BarChart2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Terapi Alanına Göre Katılım Dağılımı</span>
            </h4>

            <div className="space-y-3 pt-1">
              {Object.entries(stats.therapyBreakdown).map(([therapyName, data]) => {
                if (data.total === 0) return null;
                const percent = Math.round((data.katildi / data.total) * 100) || 0;

                return (
                  <div key={therapyName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span className="flex items-center gap-1.5">
                        <span>{getTherapyIcon(therapyName)}</span>
                        <span>{therapyName}</span>
                      </span>
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">
                        {data.katildi} / {data.total} Katıldı (%{percent})
                      </span>
                    </div>

                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer transition"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
