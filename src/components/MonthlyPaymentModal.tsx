import React, { useState } from 'react';
import { X, CreditCard, Calendar, CheckCircle2, Clock, AlertCircle, Save, Banknote, Building2, Wallet } from 'lucide-react';
import { MonthlyPaymentRecord, PaymentStatus, PaymentMethod } from '../types';
import { MONTH_NAMES_TR } from '../data/initialData';

interface MonthlyPaymentModalProps {
  monthKey: string; // YYYY-MM
  calculatedTotalFee: number;
  ozelSessionCount: number;
  existingRecord?: MonthlyPaymentRecord;
  onSave: (record: MonthlyPaymentRecord) => void;
  onClose: () => void;
}

export const MonthlyPaymentModal: React.FC<MonthlyPaymentModalProps> = ({
  monthKey,
  calculatedTotalFee,
  ozelSessionCount,
  existingRecord,
  onSave,
  onClose,
}) => {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthName = MONTH_NAMES_TR[parseInt(monthStr, 10) - 1];

  const [status, setStatus] = useState<PaymentStatus>(
    existingRecord?.status || 'bekliyor'
  );
  const [paidAmount, setPaidAmount] = useState<number>(
    existingRecord?.paidAmount !== undefined
      ? existingRecord.paidAmount
      : status === 'odendi'
      ? calculatedTotalFee
      : 0
  );
  const [paymentDate, setPaymentDate] = useState<string>(
    existingRecord?.paymentDate || new Date().toISOString().split('T')[0]
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    existingRecord?.paymentMethod || 'eft'
  );
  const [note, setNote] = useState<string>(existingRecord?.note || '');

  const handleStatusChange = (newStatus: PaymentStatus) => {
    setStatus(newStatus);
    if (newStatus === 'odendi') {
      setPaidAmount(calculatedTotalFee);
    } else if (newStatus === 'bekliyor') {
      setPaidAmount(0);
    } else if (newStatus === 'kismi' && paidAmount === 0) {
      setPaidAmount(Math.round(calculatedTotalFee / 2));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedRecord: MonthlyPaymentRecord = {
      monthKey,
      status,
      totalFeeCalculated: calculatedTotalFee,
      paidAmount: status === 'odendi' ? calculatedTotalFee : paidAmount,
      paymentDate: status !== 'bekliyor' ? paymentDate : undefined,
      paymentMethod: status !== 'bekliyor' ? paymentMethod : undefined,
      note,
      updatedAt: new Date().toISOString(),
    };
    onSave(updatedRecord);
    onClose();
  };

  return (
    <div className="sheet-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-[70] animate-in fade-in duration-200">
      <div className="sheet-panel bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Header */}
        <div className="bg-blue-950 text-white p-4 flex items-center justify-between border-b border-blue-900">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-xl text-white shadow-xs">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] sm:text-xs font-bold uppercase text-blue-300 tracking-wider">
                Aylık Toplam Ücret & Tahsilat
              </div>
              <h3 className="font-extrabold text-base sm:text-lg">
                {monthName} {yearStr} Ödeme Kaydı
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-1.5 hover:bg-blue-900 rounded-lg text-blue-300 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Month Summary Banner */}
          <div className="bg-slate-50 dark:bg-slate-900/80 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Aylık Hesaplanan Özel Ücret
              </div>
              <div className="text-xl font-black text-amber-600 dark:text-amber-400">
                {calculatedTotalFee.toLocaleString('tr-TR')} TL
              </div>
              <div className="text-[11px] font-medium text-slate-400">
                ({ozelSessionCount} adet özel seans)
              </div>
            </div>

            <span
              className={`px-3 py-1 rounded-xl text-xs font-extrabold ${
                status === 'odendi'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300'
                  : status === 'kismi'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                  : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {status === 'odendi' ? '✅ Ödendi' : status === 'kismi' ? '⚠️ Kısmi Ödendi' : '⏳ Ödeme Bekliyor'}
            </span>
          </div>

          {/* Payment Status Dropdown */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Ödeme Durumu:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleStatusChange('bekliyor')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition flex flex-col items-center gap-1 cursor-pointer ${
                  status === 'bekliyor'
                    ? 'bg-slate-800 text-white border-slate-800 ring-2 ring-slate-400'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>Bekliyor</span>
              </button>

              <button
                type="button"
                onClick={() => handleStatusChange('odendi')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition flex flex-col items-center gap-1 cursor-pointer ${
                  status === 'odendi'
                    ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-400'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Ödendi (Tam)</span>
              </button>

              <button
                type="button"
                onClick={() => handleStatusChange('kismi')}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition flex flex-col items-center gap-1 cursor-pointer ${
                  status === 'kismi'
                    ? 'bg-amber-500 text-slate-950 border-amber-500 ring-2 ring-amber-400'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                <AlertCircle className="w-4 h-4" />
                <span>Kısmi Ödendi</span>
              </button>
            </div>
          </div>

          {/* Paid Amount Input */}
          {status !== 'bekliyor' && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ödenen Miktar (TL):
                  </label>
                  <input
                    type="number"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(Number(e.target.value))}
                    disabled={status === 'odendi'}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl font-black text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ödeme Tarihi:
                  </label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Payment Method Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Ödeme Yöntemi:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('eft')}
                    className={`p-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                      paymentMethod === 'eft'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Havale/EFT</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('elden')}
                    className={`p-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                      paymentMethod === 'elden'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Elden (Nakit)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('kredi_karti')}
                    className={`p-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                      paymentMethod === 'kredi_karti'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Kredi Kartı</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('diger')}
                    className={`p-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                      paymentMethod === 'diger'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span>Diğer</span>
                  </button>
                </div>
              </div>

              {/* Note / Receipt Number input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Açıklama / Dekont No / Not:
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Örn: Garanti Bankası Dekont #98721 veya Elden teslim alındı"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              İptal
            </button>

            <button
              type="submit"
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Kaydı Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
