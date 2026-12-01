import React from 'react';
import { Calculator, FileText, Stethoscope, Banknote, Coins, CheckCircle, Clock, RefreshCw, CreditCard, ChevronRight, Info, Wallet, PieChart } from 'lucide-react';
import { DateRangeSummary } from '../types';
import { formatTurkishDateKey, getMonthNameFromDateKey } from '../utils/dateUtils';

interface SummaryCardProps {
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  summary: DateRangeSummary;
  onCalculate: () => void;
  onExportPdf: () => void;
  onOpenMonthlyPayment?: () => void;
  onOpenPaymentHistory?: () => void;
  onOpenStats?: () => void;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  summary,
  onCalculate,
  onExportPdf,
  onOpenMonthlyPayment,
  onOpenPaymentHistory,
  onOpenStats,
}) => {
  const paymentRecord = summary.monthlyPaymentRecord;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-xs mb-4 sm:mb-6 transition-all w-full max-w-full overflow-hidden box-border">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3.5 border-b border-slate-100 dark:border-slate-800 w-full min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 w-full md:w-auto">
          <div className="p-2 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
            <Calculator className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-widest truncate">
              Hesaplama & Raporlama
            </h2>
            <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              Tarih Aralığı Özeti & Aylık Tahsilat
            </div>
          </div>
        </div>

        {/* Quick Action Buttons Header */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full md:w-auto shrink-0">
          {onOpenStats && (
            <button
              type="button"
              onClick={onOpenStats}
              className="w-full sm:w-auto px-2.5 sm:px-3 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 rounded-xl text-xs font-extrabold border border-blue-300 dark:border-blue-800 transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs truncate"
            >
              <PieChart className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">Katılım Paneli</span>
            </button>
          )}

          {onOpenPaymentHistory && (
            <button
              type="button"
              onClick={onOpenPaymentHistory}
              className="w-full sm:w-auto px-2.5 sm:px-3 py-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-extrabold border border-emerald-300 dark:border-emerald-800 transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs truncate"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">Ödeme Geçmişi</span>
            </button>
          )}

          {onOpenMonthlyPayment && (
            <button
              type="button"
              onClick={onOpenMonthlyPayment}
              className="w-full sm:w-auto px-2.5 sm:px-3 py-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-extrabold border border-amber-300 dark:border-amber-800 transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs truncate"
            >
              <CreditCard className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">Aylık Ödeme Kaydı</span>
            </button>
          )}
        </div>
      </div>

      {/* Inputs & Action buttons - Ultra-responsive mobile & desktop layout */}
      <div className="flex flex-col gap-3 mb-5 w-full min-w-0">
        {/* Date Inputs in Flex/Grid with custom date controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full min-w-0">
          {/* Start Date */}
          <div className="flex flex-col gap-1 w-full min-w-0">
            <label className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
              Başlangıç Tarihi
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="w-full min-w-0 max-w-full h-11 px-3 py-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-slate-800 dark:text-slate-100 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition box-border block appearance-none"
            />
          </div>

          {/* End Date */}
          <div className="flex flex-col gap-1 w-full min-w-0">
            <label className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
              Bitiş Tarihi
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="w-full min-w-0 max-w-full h-11 px-3 py-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-slate-800 dark:text-slate-100 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition box-border block appearance-none"
            />
          </div>
        </div>

        {/* Action Buttons Container */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full min-w-0">
          {/* Recalculate Button */}
          <button
            type="button"
            onClick={onCalculate}
            className="w-full h-11 px-4 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer box-border"
          >
            <Calculator className="w-4 h-4 shrink-0" />
            <span>Özeti Hesapla</span>
          </button>

          {/* PDF Export Button */}
          <button
            type="button"
            onClick={onExportPdf}
            className="w-full h-11 px-4 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 active:scale-[0.99] text-white rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer box-border"
          >
            <FileText className="w-4 h-4 text-blue-400 shrink-0" />
            <span>PDF Rapor Al</span>
          </button>
        </div>
      </div>

      {/* 3 Main Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full min-w-0">
        {/* Card 1: Raporlu Seanslar */}
        <div className="bg-slate-50/50 dark:bg-slate-800/40 border-l-4 border-emerald-500 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 sm:p-3.5 flex items-center justify-between min-w-0 w-full box-border">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1 mb-1">
              <div className="text-[11px] font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider flex items-center gap-1.5 truncate">
                <Stethoscope className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">Raporlu Seanslar</span>
              </div>
              <span className="text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded shrink-0">
                Maks. 8 Saat/Ay
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white truncate">
              {summary.raporluCount} <span className="text-xs font-bold text-slate-500 dark:text-slate-400">/ 8 Seans</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
              Toplam {summary.raporluHours} saat (Aylık RAM/MEB Kotası)
            </div>
          </div>
        </div>

        {/* Card 2: Özel Ücretli Seanslar */}
        <div className="bg-slate-50/50 dark:bg-slate-800/40 border-l-4 border-blue-500 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 sm:p-3.5 flex items-center justify-between min-w-0 w-full box-border">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1 flex items-center gap-1.5 truncate">
              <Banknote className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">Özel Ücretli Seanslar</span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white truncate">
              {summary.ozelCount}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
              Toplam {summary.ozelHours} saat
            </div>
          </div>
        </div>

        {/* Card 3: Toplam Ücret & Tahsilat Durumu */}
        <div
          onClick={onOpenMonthlyPayment}
          className="bg-slate-50/50 dark:bg-slate-800/40 border-l-4 border-amber-500 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 sm:p-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/80 transition min-w-0 w-full box-border"
        >
          <div className="flex items-center justify-between gap-1 min-w-0">
            <div className="text-[11px] font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1 flex items-center gap-1.5 truncate">
              <Coins className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">Aylık Toplam Ücret</span>
            </div>
            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.5 rounded shrink-0">
              {paymentRecord?.status === 'odendi' ? '✅ Ödendi' : paymentRecord?.status === 'kismi' ? '⚠️ Kısmi' : '⏳ Bekliyor'}
            </span>
          </div>

          <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 truncate">
            {summary.totalFee.toLocaleString('tr-TR')} TL
          </div>

          {/* Payment Status Breakdown Pills */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2 pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[11px] min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                <CheckCircle className="w-3 h-3 shrink-0" />
                <span>Ödendi: {summary.paidTotalFee.toLocaleString('tr-TR')} TL</span>
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden xs:inline">•</span>
              <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 shrink-0">
                <Clock className="w-3 h-3 shrink-0" />
                <span>Kalan: {summary.pendingTotalFee.toLocaleString('tr-TR')} TL</span>
              </span>
            </div>

            {paymentRecord?.paymentMethod && (
              <span className="text-[10px] font-extrabold uppercase text-slate-500 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded shrink-0">
                {paymentRecord.paymentMethod === 'eft' ? 'Havale/EFT' : paymentRecord.paymentMethod === 'elden' ? 'Elden' : paymentRecord.paymentMethod === 'kredi_karti' ? 'Kredi Kartı' : 'Diğer'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Cross-Month Makeup Notes Banner */}
      {summary.crossMonthMakeups && summary.crossMonthMakeups.length > 0 && (
        <div className="mt-4 p-3 sm:p-3.5 bg-purple-50/90 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 space-y-2 w-full min-w-0 box-border">
          <div className="font-extrabold text-xs text-purple-950 dark:text-purple-200 flex items-center gap-1.5 min-w-0">
            <RefreshCw className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
            <span className="break-words">Seçili Dönemde Yapılan Telafi Ders Notları ({summary.crossMonthMakeups.length} Ders):</span>
          </div>

          <div className="space-y-1.5 w-full min-w-0">
            {summary.crossMonthMakeups.map((item, idx) => (
              <div
                key={idx}
                className="p-2 bg-white/80 dark:bg-slate-900/60 rounded-lg border border-purple-100 dark:border-purple-900/60 text-xs text-slate-700 dark:text-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 w-full min-w-0 box-border"
              >
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className="font-bold text-slate-900 dark:text-white shrink-0">
                    📍 {formatTurkishDateKey(item.makeupDateStr)}
                  </span>
                  <span className="text-slate-400 hidden xs:inline">•</span>
                  <span className="break-words">
                    <strong className="text-purple-800 dark:text-purple-300 font-extrabold">
                      {formatTurkishDateKey(item.originalDateStr)}
                    </strong> ({getMonthNameFromDateKey(item.originalDateStr)} Ayı) iptal edilen dersinin telafisidir.
                  </span>
                  {item.therapyType && (
                    <span className="px-1.5 py-0.5 bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-300 rounded text-[10px] font-bold shrink-0">
                      {item.therapyType}
                    </span>
                  )}
                </div>

                {item.note && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 italic break-words shrink-0">
                    "{item.note}"
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};


