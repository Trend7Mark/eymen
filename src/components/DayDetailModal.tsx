import React, { useState, useMemo } from 'react';
import {
  X,
  Plus,
  Trash2,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  Stethoscope,
  Banknote,
  Calendar,
  Save,
  MessageSquare,
  CreditCard,
  RefreshCw,
} from 'lucide-react';
import {
  CalendarGridDay,
  formatDateKey,
  formatTurkishDateKey,
  isCanceledOrRescheduled,
  detectSessionConflicts,
  checkTargetDateConflict,
  timeToMinutes,
  getSessionFee,
} from '../utils/dateUtils';
import { DaySession, AttendanceStatus, SessionType, PaymentStatus, ProgramConfig, DayOverride } from '../types';
import { DAY_NAMES_TR, MONTH_NAMES_TR, DEFAULT_THERAPY_CATEGORIES, getTherapyIcon } from '../data/initialData';

interface DayDetailModalProps {
  day: CalendarGridDay;
  childName: string;
  defaultFee: number;
  config?: ProgramConfig;
  overrides?: Record<string, DayOverride>;
  onClose: () => void;
  onSaveDayOverride: (
    dateStr: string,
    isOffDay: boolean,
    customReason: string,
    sessions: DaySession[]
  ) => void;
  onConfirmScheduleMakeup?: (
    originalDateStr: string,
    originalSessionId: string,
    targetDateStr: string,
    targetTime: string,
    therapyType: string,
    sessionType: SessionType,
    note: string
  ) => Promise<void> | void;
}

export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  day,
  childName,
  defaultFee,
  config,
  overrides,
  onClose,
  onSaveDayOverride,
  onConfirmScheduleMakeup,
}) => {
  const [isOffDay, setIsOffDay] = useState<boolean>(day.isOffDay);
  const [customReason, setCustomReason] = useState<string>(day.isCustomOffReason || 'Kapalı');
  const [sessions, setSessions] = useState<DaySession[]>([...day.sessions]);
  const [showConflictConfirm, setShowConflictConfirm] = useState<boolean>(false);

  // Real-time conflict detection across sessions in the current day
  const sessionConflicts = useMemo(() => {
    return detectSessionConflicts(sessions);
  }, [sessions]);

  const hasAnyConflict = useMemo(() => {
    return Object.values(sessionConflicts).some((c: { hasConflict: boolean }) => c.hasConflict);
  }, [sessionConflicts]);

  // Makeup target options state per session
  const [sessionMakeupDates, setSessionMakeupDates] = useState<Record<string, string>>({});
  const [sessionMakeupTimes, setSessionMakeupTimes] = useState<Record<string, string>>({});
  const [sessionMakeupCategories, setSessionMakeupCategories] = useState<Record<string, string>>({});
  const [scheduledSuccessIds, setScheduledSuccessIds] = useState<Record<string, string>>({});

  // Parse formatted Turkish date
  const [y, m, d] = day.dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const formattedDate = `${d} ${MONTH_NAMES_TR[m - 1]} ${y} ${DAY_NAMES_TR[dateObj.getDay()]}`;

  const handleStatusChange = (sessionId: string, newStatus: AttendanceStatus) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id === sessionId) {
          const isCanceledType = isCanceledOrRescheduled(newStatus) || newStatus === 'telafi';
          return {
            ...s,
            status: newStatus,
            needsMakeup: isCanceledType ? true : s.needsMakeup,
          };
        }
        return s;
      })
    );
  };

  const handlePaymentStatusChange = (sessionId: string, paymentStatus: PaymentStatus) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, paymentStatus } : s))
    );
  };

  const handlePaidAmountChange = (sessionId: string, paidAmount: number) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, paidAmount } : s))
    );
  };

  const handleToggleMakeupResolved = (sessionId: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, isMakeupResolved: !s.isMakeupResolved } : s))
    );
  };

  const handleToggleNeedsMakeup = (sessionId: string, needs: boolean) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, needsMakeup: needs } : s))
    );
  };

  const handleNoteChange = (sessionId: string, note: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, note } : s))
    );
  };

  const handleTherapyTypeChange = (sessionId: string, therapyType: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, therapyType, feeOverride: undefined } : s)) // ücret yeni alana göre belirlensin
    );
  };

  const handleFeeChange = (sessionId: string, value: string) => {
    const fee = value === '' ? undefined : Math.max(0, Number(value));
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, feeOverride: fee } : s)));
  };

  const handleTypeChange = (sessionId: string, type: SessionType) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, type } : s))
    );
  };

  const handleTimeChange = (sessionId: string, time: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, time } : s))
    );
  };

  const handleAddSession = () => {
    // Determine a smart non-conflicting time slot among typical daytime hours
    const candidates = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
    let selectedTime = '14:00';
    for (const cand of candidates) {
      const cStart = timeToMinutes(cand);
      const cEnd = cStart + 40;
      const isTaken = sessions.some((s) => {
        if (s.status === 'iptal' || s.status === 'ertelendi') return false;
        const sStart = timeToMinutes(s.time);
        const sEnd = sStart + (s.durationMinutes || 40);
        return cStart < sEnd && sStart < cEnd;
      });
      if (!isTaken) {
        selectedTime = cand;
        break;
      }
    }

    const newSession: DaySession = {
      id: `custom-${Date.now()}`,
      time: selectedTime,
      type: 'ozel',
      status: 'bekliyor',
      therapyType: 'Özel Eğitim',
    };
    setSessions((prev) => [...prev, newSession]);
    setIsOffDay(false);
  };

  const handleDeleteSession = (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleSave = (bypassConfirm = false) => {
    if (hasAnyConflict && !bypassConfirm) {
      setShowConflictConfirm(true);
      return;
    }
    onSaveDayOverride(day.dateStr, isOffDay, customReason, sessions);
    onClose();
  };


  return (
    <div className="sheet-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-200">
      <div className="sheet-panel bg-white dark:bg-slate-800 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                {childName}'in Seans Detayları
              </div>
              <h3 className="font-bold text-base sm:text-lg">{formattedDate}</h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {/* Day Status Toggle (Work / Off Day) */}
          <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Günün Durumu
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bu günü tatil (kapalı) veya çalışma günü olarak belirleyin.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsOffDay(!isOffDay)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  isOffDay
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-emerald-600 text-white shadow-sm'
                }`}
              >
                {isOffDay ? 'Kapalı (Tatil)' : 'Açık (Çalışma)'}
              </button>
            </div>
          </div>

          {isOffDay ? (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Tatil / Kapalı Nedeni
              </label>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Örn: Kar Tatili, Resmi Tatil, İzinli, Kapalı"
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-rose-400 outline-none"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['❄️ Kar Tatili', '🏛️ Resmi Tatil', '👩‍🏫 Öğretmen İzinli', '🤒 Öğrenci Hastalık', '🌴 İdari Tatil', '🚪 Kurum Kapalı'].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setCustomReason(reason)}
                    className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Sessions List */
            <div className="space-y-3">
              {/* Conflict Alert Banner */}
              {hasAnyConflict && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/70 border-2 border-rose-400 dark:border-rose-600 rounded-xl text-rose-900 dark:text-rose-100 flex items-start gap-2.5 shadow-xs animate-in fade-in">
                  <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <div className="font-black text-sm flex items-center gap-1.5 flex-wrap">
                      <span>⚠️ Ders Çakışması Uyarısı</span>
                      <span className="px-2 py-0.5 bg-rose-600 text-white rounded-full text-[10px] font-black tracking-wide">
                        Aynı Saat Dilimi
                      </span>
                    </div>
                    <p className="font-medium text-rose-800 dark:text-rose-200 text-[11px] sm:text-xs">
                      Aynı gün içinde aynı saatte veya çakışan saat aralıklarında birden fazla ders bulunuyor. Çakışan dersler aşağıda kırmızı uyarı çerçevesiyle belirtilmiştir.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Seanslar ({sessions.length})</span>
                </h4>

                <button
                  onClick={handleAddSession}
                  className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 flex items-center gap-1 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-sky-800 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Yeni Seans Ekle</span>
                </button>
              </div>

              {sessions.length === 0 ? (
                <div className="text-center py-6 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 text-xs">
                  Bu gün için tanımlı seans bulunmuyor. Yandaki butondan ekleyebilirsiniz.
                </div>
              ) : (
                sessions.map((s, idx) => {
                  const isMakeup =
                    s.type === 'telafi' ||
                    !!s.isMakeupForSessionId ||
                    !!s.originalDateStr ||
                    (!!s.note && s.note.toLowerCase().includes('telafi'));

                  const conflictInfo = sessionConflicts[s.id];
                  const hasThisConflict = conflictInfo?.hasConflict;

                  return (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-xl border space-y-3 transition-all ${
                      hasThisConflict
                        ? 'bg-rose-50/70 dark:bg-rose-950/50 border-rose-400 dark:border-rose-600 ring-2 ring-rose-400/50 border-l-4 border-l-rose-600 shadow-xs'
                        : isMakeup
                        ? 'bg-purple-50/80 dark:bg-purple-950/40 border-purple-300 dark:border-purple-800/80 border-l-4 border-l-purple-600'
                        : s.type === 'raporlu'
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80 border-l-4 border-l-emerald-600'
                        : 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/80 border-l-4 border-l-blue-600'
                    }`}
                  >
                    {/* Header line of session */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Time Picker */}
                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={s.time}
                            onChange={(e) => handleTimeChange(s.id, e.target.value)}
                            className={`px-2 py-1 bg-white dark:bg-slate-800 border rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 outline-none ${
                              hasThisConflict
                                ? 'border-rose-500 ring-2 ring-rose-300 dark:ring-rose-900'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          />
                          {hasThisConflict && (
                            <span
                              title="Aynı saat diliminde başka bir ders ile çakışıyor!"
                              className="px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-600 text-white flex items-center gap-1 animate-pulse shadow-xs"
                            >
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>Çakışma!</span>
                            </span>
                          )}
                        </div>

                        {/* Session Type Picker */}
                        <select
                          value={s.type}
                          onChange={(e) =>
                            handleTypeChange(s.id, e.target.value as SessionType)
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold text-white border-none outline-none ${
                            isMakeup
                              ? 'bg-purple-600'
                              : s.type === 'raporlu'
                              ? 'bg-emerald-600'
                              : 'bg-blue-600'
                          }`}
                        >
                          <option value="raporlu">🩺 Raporlu Seans</option>
                          <option value="ozel">💸 Özel Ücretli ({(config ? getSessionFee(day.dateStr, s, config) : defaultFee).toLocaleString('tr-TR')} TL)</option>
                          {isMakeup && <option value="telafi">🔄 Telafi Dersi</option>}
                        </select>

                        {isMakeup && (
                          <span className="px-2 py-0.5 bg-purple-200 dark:bg-purple-900 text-purple-900 dark:text-purple-100 rounded-md text-[10px] font-extrabold border border-purple-300 dark:border-purple-700">
                            🔄 Telafi
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(s.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                          title="Seansı Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Conflict Explanation Box */}
                    {hasThisConflict && (
                      <div className="bg-rose-100/90 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 rounded-xl p-2.5 text-xs text-rose-950 dark:text-rose-100 flex items-start gap-2 shadow-2xs">
                        <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <div className="space-y-0.5 flex-1">
                          <span className="font-black text-[11px] uppercase tracking-wider block text-rose-700 dark:text-rose-300">
                            ⚠️ Aynı Saat Diliminde Ders Çakışması:
                          </span>
                          {conflictInfo.conflicts.map((c, i) => (
                            <div key={i} className="text-xs font-semibold leading-relaxed">
                              • {c.message}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Therapy category & Attendance status */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Terapi Alanı
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span className="text-lg leading-none shrink-0" role="img" aria-label="terapi-icon">
                            {getTherapyIcon(s.therapyType)}
                          </span>
                          <select
                            value={s.therapyType || ''}
                            onChange={(e) => handleTherapyTypeChange(s.id, e.target.value)}
                            className="w-full px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100"
                          >
                            <option value="">Seçiniz...</option>
                            {DEFAULT_THERAPY_CATEGORIES.map((cat) => (
                              <option key={cat.id} value={cat.name}>
                                {cat.icon} {cat.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Attendance status radio/pills */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Devam Durumu
                        </label>
                        <select
                          value={s.status}
                          onChange={(e) =>
                            handleStatusChange(s.id, e.target.value as AttendanceStatus)
                          }
                          className={`w-full px-2 py-1 rounded-lg text-xs font-bold border ${
                            s.status === 'katildi'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : s.status === 'gelmedi'
                              ? 'bg-rose-200 text-rose-950 border-rose-400 font-extrabold'
                              : s.status === 'ogretmen_izin'
                              ? 'bg-indigo-100 text-indigo-900 border-indigo-300 font-bold'
                              : s.status === 'hastalik'
                              ? 'bg-purple-100 text-purple-800 border-purple-300'
                              : s.status === 'kar_tatili'
                              ? 'bg-sky-100 text-sky-800 border-sky-300'
                              : s.status === 'ertelendi'
                              ? 'bg-orange-100 text-orange-900 border-orange-300'
                              : s.status === 'veli_izin'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : s.status === 'kurum_kapali'
                              ? 'bg-rose-100 text-rose-900 border-rose-300'
                              : s.status === 'iptal'
                              ? 'bg-slate-200 text-slate-700 border-slate-300 line-through'
                              : s.status === 'telafi'
                              ? 'bg-purple-200 text-purple-900 border-purple-400 font-extrabold'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300'
                          }`}
                        >
                          <option value="bekliyor">⏳ Bekliyor (Yapılmadı)</option>
                          <option value="katildi">✅ Katıldı (Gidildi / Tamamlandı)</option>
                          <option value="gelmedi">⚠️ Gelmedi (Mazeretsiz)</option>
                          <option value="ogretmen_izin">👩‍🏫 Öğretmen İzinli / Raporlu</option>
                          <option value="hastalik">🤒 Öğrenci Hastalık / Raporlu</option>
                          <option value="kar_tatili">❄️ Kar Tatili / Olumsuz Hava</option>
                          <option value="ertelendi">🔁 Ertelendi (Farklı Güne Alındı)</option>
                          <option value="veli_izin">📝 Veli İzni / Özel Mazeret</option>
                          <option value="kurum_kapali">🏛️ Kurum Kapalı / İdari Tatil</option>
                          <option value="iptal">❌ İptal Edildi</option>
                          <option value="telafi">🔄 Telafi Dersi Olarak Yapılacak</option>
                        </select>
                        {!isCanceledOrRescheduled(s.status) && s.status !== 'telafi' && !s.needsMakeup && (
                          <button
                            type="button"
                            onClick={() => {
                              handleStatusChange(s.id, 'telafi');
                              handleToggleNeedsMakeup(s.id, true);
                            }}
                            className="mt-1.5 px-2 py-0.5 bg-purple-100 hover:bg-purple-200 dark:bg-purple-950/60 dark:hover:bg-purple-900/80 text-purple-800 dark:text-purple-300 rounded text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Telafi Planla</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Bu derse özel ücret */}
                    {s.type === 'ozel' && !isMakeup && config && (
                      <div>
                        <label htmlFor={`ucret-${s.id}`} className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Bu dersin ücreti (TL)
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            id={`ucret-${s.id}`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={50}
                            value={s.feeOverride ?? ''}
                            placeholder={String(getSessionFee(day.dateStr, { ...s, feeOverride: undefined }, config))}
                            onChange={(e) => handleFeeChange(s.id, e.target.value)}
                            className="w-28 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100"
                          />
                          <span className="text-[11px] text-slate-600 dark:text-slate-400">
                            {s.feeOverride === undefined || s.feeOverride === null
                              ? 'Terapi alanına göre belirlendi. Farklıysa yazın.'
                              : 'Elle yazıldı. Silerseniz terapi alanına göre belirlenir.'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Telafi Scheduling Box for Canceled / Sick / Snow Holiday / Postponed / Makeup Sessions */}
                    {(isCanceledOrRescheduled(s.status) || s.status === 'telafi' || s.needsMakeup === true) && (
                      <div className="bg-purple-50/90 dark:bg-purple-950/40 p-3.5 rounded-xl border border-purple-200 dark:border-purple-900/60 space-y-3">
                        <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                          <span className="font-extrabold text-purple-950 dark:text-purple-200 flex items-center gap-1.5">
                            <RefreshCw className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                            <span>Telafi Planlama Paneli</span>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleNeedsMakeup(s.id, true)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                s.needsMakeup !== false
                                  ? 'bg-purple-600 text-white shadow-xs'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              ✅ Telafi Edilsin
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleNeedsMakeup(s.id, false)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                s.needsMakeup === false
                                  ? 'bg-rose-600 text-white shadow-xs'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              🚫 Edilmesin
                            </button>
                          </div>
                        </div>

                        {s.needsMakeup !== false && (
                          <div className="space-y-3 pt-2 border-t border-purple-200/80 dark:border-purple-900/50">
                            {s.isMakeupResolved ? (
                              <div className="p-2.5 bg-emerald-100/90 dark:bg-emerald-950/60 rounded-lg border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
                                <span className="font-bold flex items-center gap-1.5">
                                  <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  <span>Bu dersin telafisi başka bir güne randevulandı.</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleMakeupResolved(s.id)}
                                  className="text-[10px] font-bold underline text-emerald-800 dark:text-emerald-300 hover:opacity-80 cursor-pointer"
                                >
                                  Değiştir / Yeniden Seç
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-2.5 bg-white/90 dark:bg-slate-900/80 p-3 rounded-xl border border-purple-200/80 dark:border-purple-900/50">
                                <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                                  <span>📅 Telafi Edileceği Tarih ve Saat:</span>
                                  <span className="text-[10px] text-purple-700 dark:text-purple-300 font-bold">Gelecek Aylar Dahil</span>
                                </div>

                                {/* Target Date Picker & Quick Shortcuts */}
                                <div className="space-y-1.5">
                                  <input
                                    type="date"
                                    value={sessionMakeupDates[s.id] || formatDateKey(new Date())}
                                    onChange={(e) => setSessionMakeupDates((prev) => ({ ...prev, [s.id]: e.target.value }))}
                                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-purple-500"
                                  />

                                  {/* Quick Month Shortcuts */}
                                  <div className="flex items-center gap-1 flex-wrap text-[10px]">
                                    <span className="font-bold text-slate-400 mr-1">Hızlı Ay:</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const d = new Date();
                                        setSessionMakeupDates((prev) => ({ ...prev, [s.id]: formatDateKey(d) }));
                                      }}
                                      className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 rounded font-bold hover:bg-purple-200 transition cursor-pointer"
                                    >
                                      📍 Bu Ay
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const base = new Date(day.dateStr);
                                        base.setMonth(base.getMonth() + 1);
                                        setSessionMakeupDates((prev) => ({ ...prev, [s.id]: formatDateKey(base) }));
                                      }}
                                      className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 rounded font-bold hover:bg-purple-200 transition cursor-pointer"
                                    >
                                      ⏩ +1 Ay Sonra
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const base = new Date(day.dateStr);
                                        base.setMonth(base.getMonth() + 2);
                                        setSessionMakeupDates((prev) => ({ ...prev, [s.id]: formatDateKey(base) }));
                                      }}
                                      className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 rounded font-bold hover:bg-purple-200 transition cursor-pointer"
                                    >
                                      ⏩ +2 Ay Sonra
                                    </button>
                                  </div>
                                </div>

                                {/* Target Time & Therapy Category */}
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                      Telafi Saati
                                    </label>
                                    <input
                                      type="time"
                                      value={sessionMakeupTimes[s.id] || s.time || '14:00'}
                                      onChange={(e) => setSessionMakeupTimes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                                      className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                      Terapi Alanı
                                    </label>
                                    <select
                                      value={sessionMakeupCategories[s.id] || s.therapyType || 'Özel Eğitim'}
                                      onChange={(e) => setSessionMakeupCategories((prev) => ({ ...prev, [s.id]: e.target.value }))}
                                      className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100"
                                    >
                                      {DEFAULT_THERAPY_CATEGORIES.map((cat) => (
                                        <option key={cat.id} value={cat.name}>
                                          {cat.icon} {cat.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                {/* Target Makeup Conflict Check */}
                                {config && overrides && (() => {
                                  const targetDate = sessionMakeupDates[s.id] || formatDateKey(new Date());
                                  const targetTime = sessionMakeupTimes[s.id] || s.time || '14:00';
                                  const targetConflict = checkTargetDateConflict(targetDate, targetTime, 40, config, overrides);
                                  if (!targetConflict.hasConflict) return null;
                                  return (
                                    <div className="p-2.5 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200 text-xs rounded-lg flex items-start gap-2 shadow-2xs">
                                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                      <div className="space-y-0.5 flex-1">
                                        <span className="font-extrabold block text-amber-800 dark:text-amber-300">
                                          ⚠️ Hedef Tarihte Ders Çakışması Uyarısı:
                                        </span>
                                        <p className="text-[11px] font-medium leading-tight">
                                          {targetConflict.message}
                                        </p>
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* Action Button */}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const targetDate = sessionMakeupDates[s.id] || formatDateKey(new Date());
                                    const targetTime = sessionMakeupTimes[s.id] || s.time || '14:00';
                                    const targetCat = sessionMakeupCategories[s.id] || s.therapyType || 'Özel Eğitim';
                                    if (onConfirmScheduleMakeup) {
                                      await onConfirmScheduleMakeup(
                                        day.dateStr,
                                        s.id,
                                        targetDate,
                                        targetTime,
                                        targetCat,
                                        'raporlu',
                                        `${formatTurkishDateKey(day.dateStr)} iptal dersi telafisi`
                                      );
                                      handleToggleMakeupResolved(s.id);
                                      setScheduledSuccessIds((prev) => ({
                                        ...prev,
                                        [s.id]: `${formatTurkishDateKey(targetDate)} tarihine kaydedildi!`,
                                      }));
                                    }
                                  }}
                                  className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-extrabold transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer mt-1"
                                >
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>Telafi Randevusunu Takvime İşle</span>
                                </button>

                                {scheduledSuccessIds[s.id] && (
                                  <div className="p-1.5 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded text-center">
                                    ✅ {scheduledSuccessIds[s.id]}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {s.type === 'ozel' && isCanceledOrRescheduled(s.status) && (
                      <div className="bg-amber-50/70 dark:bg-amber-950/30 p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Özel (ücretli) seans iptallerinde telafi havuzu uygulanmaz. Telafi hakkı sadece raporlu seans iptallerinde geçerlidir.</span>
                      </div>
                    )}

                    {/* Note input */}
                    <div>
                      <div className="flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        <MessageSquare className="w-3 h-3 text-slate-400" />
                        <span>Seans Notu / Terapist Notu</span>
                      </div>
                      <input
                        type="text"
                        value={s.note || ''}
                        onChange={(e) => handleNoteChange(s.id, e.target.value)}
                        placeholder="Örn: Fizyoterapist denge çalıştırdı..."
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Conflict Confirmation Prompt */}
        {showConflictConfirm && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/90 border-t-2 border-rose-400 dark:border-rose-600 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs animate-in fade-in">
            <div className="flex items-center gap-2 text-rose-900 dark:text-rose-100 font-bold">
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>Aynı saat diliminde çakışan dersler tespit edildi! Yine de bu şekilde kaydetmek istiyor musunuz?</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowConflictConfirm(false)}
                className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition cursor-pointer"
              >
                Geri Dön ve Düzelt
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold shadow-xs transition cursor-pointer"
              >
                Evet, Yine de Kaydet
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            İptal
          </button>
          <button
            onClick={() => handleSave(false)}
            className={`px-5 py-2 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer ${
              hasAnyConflict
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {hasAnyConflict ? (
              <AlertTriangle className="w-4 h-4 text-white" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{hasAnyConflict ? 'Çakışmaya Rağmen Kaydet' : 'Kaydet ve Kapat'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
