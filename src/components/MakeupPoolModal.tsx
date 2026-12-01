import React, { useState, useMemo } from 'react';
import { X, RefreshCw, Calendar, CheckCircle2, AlertCircle, AlertTriangle, ArrowRight, Clock, ChevronLeft, Save } from 'lucide-react';
import { MakeupPoolItem, checkTargetDateConflict } from '../utils/dateUtils';
import { DAY_NAMES_TR, MONTH_NAMES_TR, DEFAULT_THERAPY_CATEGORIES, getTherapyIcon } from '../data/initialData';
import { SessionType, ProgramConfig, DayOverride } from '../types';

interface MakeupPoolModalProps {
  items: MakeupPoolItem[];
  config?: ProgramConfig;
  overrides?: Record<string, DayOverride>;
  onClose: () => void;
  onResolveMakeup: (dateStr: string, sessionId: string) => void;
  onScheduleMakeup: (item: MakeupPoolItem) => void;
  onConfirmScheduleMakeup?: (
    originalDateStr: string,
    originalSessionId: string,
    targetDateStr: string,
    targetTime: string,
    therapyType: string,
    sessionType: SessionType,
    note: string
  ) => void;
}

export const MakeupPoolModal: React.FC<MakeupPoolModalProps> = ({
  items,
  config,
  overrides,
  onClose,
  onResolveMakeup,
  onScheduleMakeup,
  onConfirmScheduleMakeup,
}) => {
  const [schedulingItem, setSchedulingItem] = useState<MakeupPoolItem | null>(null);
  
  // Scheduling Form State
  const [targetDateStr, setTargetDateStr] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
  const [targetTime, setTargetTime] = useState<string>('14:00');
  const [therapyType, setTherapyType] = useState<string>('Özel Eğitim');
  const [sessionType, setSessionType] = useState<SessionType>('raporlu');
  const [note, setNote] = useState<string>('');

  const handleStartSchedule = (item: MakeupPoolItem) => {
    setSchedulingItem(item);
    setTargetTime(item.session.time || '14:00');
    setTherapyType(item.session.therapyType || 'Özel Eğitim');
    setNote(`${item.dateStr} tarihindeki telafi hakkı için randevulandı.`);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingItem) return;

    if (onConfirmScheduleMakeup) {
      onConfirmScheduleMakeup(
        schedulingItem.dateStr,
        schedulingItem.session.id,
        targetDateStr,
        targetTime,
        therapyType,
        sessionType,
        note
      );
    } else {
      onScheduleMakeup(schedulingItem);
    }
    setSchedulingItem(null);
  };

  return (
    <div className="sheet-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-200">
      <div className="sheet-panel bg-white dark:bg-slate-800 rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Header */}
        <div className="bg-purple-950 text-white p-4 flex items-center justify-between border-b border-purple-900">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600 rounded-xl text-white shadow-xs">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-purple-300 tracking-wider">
                Telafi Edilecek Dersler Havuzu
              </div>
              <h3 className="font-extrabold text-base sm:text-lg flex items-center gap-2">
                <span>Raporlu İptal Dersler</span>
                <span className="px-2 py-0.5 bg-purple-500 text-white rounded-full text-xs font-extrabold">
                  {items.length} Ders
                </span>
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-purple-900 rounded-lg text-purple-300 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
          {schedulingItem ? (
            /* Scheduling Form */
            <form onSubmit={handleConfirm} className="space-y-4 bg-purple-50/50 dark:bg-purple-950/20 p-4 rounded-2xl border border-purple-200 dark:border-purple-800">
              <div className="flex items-center justify-between border-b border-purple-200 dark:border-purple-800 pb-3">
                <button
                  type="button"
                  onClick={() => setSchedulingItem(null)}
                  className="text-xs font-bold text-purple-700 dark:text-purple-300 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Listeye Dön</span>
                </button>
                <span className="text-xs font-extrabold text-purple-900 dark:text-purple-200">
                  🎯 Telafi Ders Randevusu
                </span>
              </div>

              {/* Info Box about Original Session */}
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-purple-200 dark:border-purple-800 text-xs space-y-1">
                <div className="font-extrabold text-purple-950 dark:text-purple-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-purple-600" />
                  <span>İptal Edilen Raporlu Ders: {schedulingItem.dateStr} ({schedulingItem.session.time})</span>
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  Türü: <strong>{schedulingItem.session.therapyType || 'Özel Eğitim'}</strong>
                </div>
              </div>

              {/* Target Date Picker */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Telafi Yapılacak Tarih (Bu Ay veya Gelecek Aylar):
                  </label>
                  <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                    📅 Sonraki aylara da ekleyebilirsiniz
                  </span>
                </div>
                
                <input
                  type="date"
                  required
                  value={targetDateStr}
                  onChange={(e) => setTargetDateStr(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-purple-500"
                />

                {/* Quick Month Shortcut Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mr-1">Hızlı Ay Seçimi:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      setTargetDateStr(d.toISOString().slice(0, 10));
                    }}
                    className="px-2 py-1 bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/50 dark:hover:bg-purple-800 text-purple-900 dark:text-purple-200 rounded-lg text-[11px] font-bold transition cursor-pointer"
                  >
                    📍 Bu Ay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const base = schedulingItem ? new Date(schedulingItem.dateStr) : new Date();
                      base.setMonth(base.getMonth() + 1);
                      setTargetDateStr(base.toISOString().slice(0, 10));
                    }}
                    className="px-2 py-1 bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/50 dark:hover:bg-purple-800 text-purple-900 dark:text-purple-200 rounded-lg text-[11px] font-bold transition cursor-pointer"
                  >
                    ⏩ +1 Ay Sonra
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const base = schedulingItem ? new Date(schedulingItem.dateStr) : new Date();
                      base.setMonth(base.getMonth() + 2);
                      setTargetDateStr(base.toISOString().slice(0, 10));
                    }}
                    className="px-2 py-1 bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/50 dark:hover:bg-purple-800 text-purple-900 dark:text-purple-200 rounded-lg text-[11px] font-bold transition cursor-pointer"
                  >
                    ⏩ +2 Ay Sonra
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const base = schedulingItem ? new Date(schedulingItem.dateStr) : new Date();
                      base.setMonth(base.getMonth() + 3);
                      setTargetDateStr(base.toISOString().slice(0, 10));
                    }}
                    className="px-2 py-1 bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/50 dark:hover:bg-purple-800 text-purple-900 dark:text-purple-200 rounded-lg text-[11px] font-bold transition cursor-pointer"
                  >
                    ⏩ +3 Ay Sonra
                  </button>
                </div>
              </div>

              {/* Target Time & Session Type */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Saat:
                  </label>
                  <input
                    type="time"
                    required
                    value={targetTime}
                    onChange={(e) => setTargetTime(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Seans Türü:
                  </label>
                  <select
                    value={sessionType}
                    onChange={(e) => setSessionType(e.target.value as SessionType)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
                  >
                    <option value="telafi">🔄 Telafi Seansı</option>
                    <option value="ozel">💸 Özel Ücretli Gün Seansı</option>
                  </select>
                </div>
              </div>

              {/* Therapy Category Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Terapi Alanı:
                </label>
                <select
                  value={therapyType}
                  onChange={(e) => setTherapyType(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
                >
                  {DEFAULT_THERAPY_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.icon} {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Note */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Not / Randevu Açıklaması:
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Veli talebiyle telafi tarihi atandı..."
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              {/* Target Conflict Warning */}
              {config && overrides && (() => {
                const targetConflict = checkTargetDateConflict(targetDateStr, targetTime, 40, config, overrides);
                if (!targetConflict.hasConflict) return null;
                return (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200 text-xs rounded-xl flex items-start gap-2 shadow-2xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold block text-amber-800 dark:text-amber-300">
                        ⚠️ Hedef Tarihte Ders Çakışması Uyarısı:
                      </span>
                      <p className="text-[11px] font-medium leading-tight mt-0.5">
                        {targetConflict.message}
                      </p>
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSchedulingItem(null)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition hover:bg-slate-300 cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-extrabold transition shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Telafiyi Seçilen Güne Kaydet</span>
                </button>
              </div>
            </form>
          ) : items.length === 0 ? (
            <div className="text-center py-10 px-4 bg-purple-50/50 dark:bg-purple-950/20 rounded-2xl border border-dashed border-purple-200 dark:border-purple-800 space-y-2">
              <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm sm:text-base">
                Harika! Telafi Bekleyen Raporlu Ders Bulunmuyor
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                İptal edilen tüm raporlu derslerin telafisi yapılmış veya telafi istenmemiştir.
              </p>
            </div>
          ) : (
            items.map(({ dateStr, session }) => {
              const [y, m, d] = dateStr.split('-').map(Number);
              const dateObj = new Date(y, m - 1, d);
              const formattedDate = `${d} ${MONTH_NAMES_TR[m - 1]} ${y} (${DAY_NAMES_TR[dateObj.getDay()]})`;

              return (
                <div
                  key={`${dateStr}-${session.id}`}
                  className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        <span>{formattedDate}</span>
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                          session.status === 'hastalik'
                            ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {session.status === 'hastalik' ? '🤒 Hastalık / İzin' : '❌ Raporlu İptal'}
                      </span>
                    </div>

                    <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 pt-0.5">
                      <span>{getTherapyIcon(session.therapyType)}</span>
                      <span>{session.therapyType || 'Genel Seans'}</span>
                      <span className="text-slate-400 font-normal">| Saat: {session.time}</span>
                    </div>

                    {session.note && (
                      <p className="text-[11px] text-slate-500 italic dark:text-slate-400">
                        Not: "{session.note}"
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => handleStartSchedule({ dateStr, session })}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                    >
                      <span>Gün/Seans Seç</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onResolveMakeup(dateStr, session.id)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                      title="Telafi Tamamlandı İşaretle"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Kapat</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Toplam {items.length} telafi dersi bekliyor.
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 text-white rounded-lg text-xs font-bold transition hover:bg-slate-900 cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
