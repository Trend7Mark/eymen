import React, { useState, useMemo } from 'react';
import {
  X,
  CreditCard,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Wallet,
  TrendingUp,
  Search,
  Filter,
  ArrowUpRight,
  Edit,
  Banknote,
  Coins,
} from 'lucide-react';
import { MonthlyPaymentRecord, ProgramConfig, DayOverride, PaymentStatus } from '../types';
import { MONTH_NAMES_TR } from '../data/initialData';
import { calculateRangeSummary, formatDateKey } from '../utils/dateUtils';

interface PaymentHistoryModalProps {
  monthlyPayments: Record<string, MonthlyPaymentRecord>;
  config: ProgramConfig;
  overrides: Record<string, DayOverride>;
  onClose: () => void;
  onOpenMonthPayment: (monthKey: string) => void;
}

interface MonthPaymentItem {
  monthKey: string; // YYYY-MM
  year: number;
  monthIndex: number; // 0-11
  monthName: string;
  calculatedTotalFee: number;
  ozelSessionCount: number;
  paidAmount: number;
  pendingAmount: number;
  status: PaymentStatus;
  paymentDate?: string;
  paymentMethod?: string;
  note?: string;
  hasRecord: boolean;
}

export const PaymentHistoryModal: React.FC<PaymentHistoryModalProps> = ({
  monthlyPayments,
  config,
  overrides,
  onClose,
  onOpenMonthPayment,
}) => {
  const currentYear = new Date().getFullYear();
  const [selectedYearFilter, setSelectedYearFilter] = useState<number | 'all'>(currentYear);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Collect all relevant month keys (from records + all months of recent years)
  const monthItems: MonthPaymentItem[] = useMemo(() => {
    const monthKeySet = new Set<string>();

    // Add keys from monthlyPayments
    Object.keys(monthlyPayments).forEach((key) => {
      if (/^\d{4}-\d{2}$/.test(key)) {
        monthKeySet.add(key);
      }
    });

    // Add all months for years from 2024 to 2030
    const yearsToInclude = [2024, 2025, 2026, 2027, 2028, 2029, 2030];
    yearsToInclude.forEach((y) => {
      for (let m = 1; m <= 12; m++) {
        const mKey = `${y}-${String(m).padStart(2, '0')}`;
        monthKeySet.add(mKey);
      }
    });

    // Convert set to array and calculate stats for each month
    const items: MonthPaymentItem[] = Array.from(monthKeySet).map((mKey) => {
      const [yStr, mStr] = mKey.split('-');
      const y = parseInt(yStr, 10);
      const mIdx = parseInt(mStr, 10) - 1;
      const mName = MONTH_NAMES_TR[mIdx] || mKey;

      const startDateStr = `${mKey}-01`;
      const lastDay = new Date(y, mIdx + 1, 0).getDate();
      const endDateStr = `${mKey}-${String(lastDay).padStart(2, '0')}`;

      // Calculate fee for month
      const summary = calculateRangeSummary(startDateStr, endDateStr, config, overrides, monthlyPayments);
      const record = monthlyPayments[mKey];

      const status: PaymentStatus = record?.status || (summary.totalFee > 0 ? 'bekliyor' : 'bekliyor');
      const paidAmount = record?.paidAmount !== undefined
        ? record.paidAmount
        : status === 'odendi'
        ? summary.totalFee
        : 0;
      const pendingAmount = Math.max(0, summary.totalFee - paidAmount);

      return {
        monthKey: mKey,
        year: y,
        monthIndex: mIdx,
        monthName: `${mName} ${y}`,
        calculatedTotalFee: summary.totalFee,
        ozelSessionCount: summary.ozelCount,
        paidAmount,
        pendingAmount,
        status,
        paymentDate: record?.paymentDate,
        paymentMethod: record?.paymentMethod,
        note: record?.note,
        hasRecord: !!record,
      };
    });

    // Filter out months that have 0 fee AND no saved payment record AND are in future years/distant past
    const filtered = items.filter((item) => {
      if (item.hasRecord) return true;
      if (item.calculatedTotalFee > 0) return true;
      // Include current year's months
      if (item.year === currentYear && item.monthIndex <= new Date().getMonth()) return true;
      return false;
    });

    // Sort reverse chronological (newest month first)
    filtered.sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    return filtered;
  }, [monthlyPayments, config, overrides, currentYear]);

  // Available years list for dropdown filter
  const availableYears = useMemo(() => {
    const years = Array.from(new Set(monthItems.map((item) => item.year)));
    years.sort((a, b) => b - a);
    return years;
  }, [monthItems]);

  // Apply filters
  const displayedItems = useMemo(() => {
    return monthItems.filter((item) => {
      // Year filter
      if (selectedYearFilter !== 'all' && item.year !== selectedYearFilter) {
        return false;
      }
      // Status filter
      if (selectedStatusFilter !== 'all' && item.status !== selectedStatusFilter) {
        return false;
      }
      // Search query filter
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesMonth = item.monthName.toLowerCase().includes(q);
        const matchesNote = item.note ? item.note.toLowerCase().includes(q) : false;
        const matchesMethod = item.paymentMethod ? item.paymentMethod.toLowerCase().includes(q) : false;
        if (!matchesMonth && !matchesNote && !matchesMethod) {
          return false;
        }
      }
      return true;
    });
  }, [monthItems, selectedYearFilter, selectedStatusFilter, searchQuery]);

  // General Aggregates
  const stats = useMemo(() => {
    let totalCalculated = 0;
    let totalPaid = 0;
    let totalPending = 0;
    let paidMonthCount = 0;

    monthItems.forEach((item) => {
      if (selectedYearFilter === 'all' || item.year === selectedYearFilter) {
        totalCalculated += item.calculatedTotalFee;
        totalPaid += item.paidAmount;
        if (item.status === 'odendi') {
          paidMonthCount++;
        }
        totalPending += item.pendingAmount;
      }
    });

    return {
      totalCalculated,
      totalPaid,
      totalPending,
      paidMonthCount,
    };
  }, [monthItems, selectedYearFilter]);

  return (
    <div className="sheet-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-in fade-in duration-200">
      <div className="sheet-panel bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Modal Header */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-600 rounded-xl text-white shadow-xs shrink-0">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-emerald-400 tracking-wider">
                Geçmiş Dönem Tahsilat Kayıtları
              </div>
              <h2 className="font-extrabold text-lg sm:text-xl text-white">
                Ödeme Geçmişi ve Raporu
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Aggregate KPI Stats Banner */}
        <div className="bg-slate-50 dark:bg-slate-900/80 p-4 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              <span>Toplam Ödenen</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 truncate">
              {stats.totalPaid.toLocaleString('tr-TR')} TL
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-500" />
              <span>Kalan Borç / Bekleyen</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 truncate">
              {stats.totalPending.toLocaleString('tr-TR')} TL
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1">
              <Coins className="w-3 h-3 text-blue-500" />
              <span>Toplam Hesaplanan</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
              {stats.totalCalculated.toLocaleString('tr-TR')} TL
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-purple-500" />
              <span>Ödenen Ay Sayısı</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-purple-600 dark:text-purple-400 truncate">
              {stats.paidMonthCount} Ay
            </div>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ay adı, not veya ödeme arayın..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Year Dropdown Filter */}
            <select
              value={selectedYearFilter}
              onChange={(e) =>
                setSelectedYearFilter(
                  e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10)
                )
              }
              className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
            >
              <option value="all">Tüm Yıllar</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} Yılı
                </option>
              ))}
            </select>

            {/* Status Dropdown Filter */}
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="odendi">✅ Ödendi</option>
              <option value="kismi">⚠️ Kısmi Ödendi</option>
              <option value="bekliyor">⏳ Ödeme Bekliyor</option>
            </select>
          </div>
        </div>

        {/* Month Payments List */}
        <div className="p-3 sm:p-5 overflow-y-auto flex-1 space-y-3">
          {displayedItems.length === 0 ? (
            <div className="text-center py-12 text-slate-400 space-y-2">
              <AlertCircle className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-semibold">
                Seçilen filtrelere uygun ödeme kaydı bulunamadı.
              </p>
            </div>
          ) : (
            displayedItems.map((item) => {
              const methodLabel =
                item.paymentMethod === 'eft'
                  ? 'Havale/EFT'
                  : item.paymentMethod === 'elden'
                  ? 'Elden Nakit'
                  : item.paymentMethod === 'kredi_karti'
                  ? 'Kredi Kartı'
                  : item.paymentMethod
                  ? 'Diğer'
                  : null;

              return (
                <div
                  key={item.monthKey}
                  className={`p-3.5 sm:p-4 rounded-2xl border transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                    item.status === 'odendi'
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60'
                      : item.status === 'kismi'
                      ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
                      : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80'
                  }`}
                >
                  {/* Left Column: Month Info & Badges */}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-base sm:text-lg text-slate-900 dark:text-white">
                        {item.monthName}
                      </span>

                      {/* Status Badge */}
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                          item.status === 'odendi'
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                            : item.status === 'kismi'
                            ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {item.status === 'odendi'
                          ? '✅ Ödendi'
                          : item.status === 'kismi'
                          ? '⚠️ Kısmi Ödendi'
                          : '⏳ Bekliyor'}
                      </span>

                      {methodLabel && (
                        <span className="px-2 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-[10px] font-bold">
                          💳 {methodLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                      <span>
                        Özel Seans: <strong>{item.ozelSessionCount} adet</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Hesaplanan: <strong>{item.calculatedTotalFee.toLocaleString('tr-TR')} TL</strong>
                      </span>
                      {item.paymentDate && (
                        <>
                          <span>•</span>
                          <span>Ödeme Tarihi: <strong>{item.paymentDate}</strong></span>
                        </>
                      )}
                    </div>

                    {item.note && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 italic bg-white/60 dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800/60">
                        💬 "{item.note}"
                      </p>
                    )}
                  </div>

                  {/* Right Column: Amount & Edit Button */}
                  <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-800">
                    <div className="text-left sm:text-right">
                      <div className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                        Yapılan Ödeme
                      </div>
                      <div
                        className={`text-lg sm:text-xl font-black ${
                          item.status === 'odendi'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : item.status === 'kismi'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {item.paidAmount.toLocaleString('tr-TR')} TL
                      </div>
                      {item.pendingAmount > 0 && item.calculatedTotalFee > 0 && (
                        <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                          Kalan: {item.pendingAmount.toLocaleString('tr-TR')} TL
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenMonthPayment(item.monthKey)}
                      className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>{item.hasRecord ? 'Düzenle' : 'Ödeme Gir'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Toplam <strong>{displayedItems.length}</strong> ay listeleniyor.
          </span>

          <button
            onClick={onClose}
            type="button"
            className="px-4 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
