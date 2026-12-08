import React, { useState, useMemo } from 'react';
import { X, Settings, Save, Plus, Trash2, Check, Clock, Stethoscope, Banknote, AlertTriangle } from 'lucide-react';
import { ProgramConfig, SessionTemplate, SessionType } from '../types';
import { DAY_NAMES_TR, DEFAULT_THERAPY_CATEGORIES } from '../data/initialData';
import { detectTemplateConflicts } from '../utils/dateUtils';
import { AppLogo } from './AppLogo';

interface ProgramSettingsModalProps {
  config: ProgramConfig;
  onClose: () => void;
  onSaveConfig: (newConfig: ProgramConfig) => void;
}

export const ProgramSettingsModal: React.FC<ProgramSettingsModalProps> = ({
  config,
  onClose,
  onSaveConfig,
}) => {
  const [childName, setChildName] = useState<string>(config.childName);
  const [sessionFee, setSessionFee] = useState<number>(config.sessionFee);
  const [workingDays, setWorkingDays] = useState<number[]>([...config.workingDays]);
  const [offDays, setOffDays] = useState<number[]>([...config.offDays]);
  const [templates, setTemplates] = useState<SessionTemplate[]>([...config.templates]);

  const templateConflicts = useMemo(() => {
    return detectTemplateConflicts(templates);
  }, [templates]);

  const hasAnyTemplateConflict = useMemo(() => {
    return Object.values(templateConflicts).some((c: { hasConflict: boolean }) => c.hasConflict);
  }, [templateConflicts]);

  const toggleDay = (dayIndex: number) => {
    if (workingDays.includes(dayIndex)) {
      setWorkingDays((prev) => prev.filter((d) => d !== dayIndex));
      if (!offDays.includes(dayIndex)) setOffDays((prev) => [...prev, dayIndex].sort());
    } else {
      setWorkingDays((prev) => [...prev, dayIndex].sort());
      setOffDays((prev) => prev.filter((d) => d !== dayIndex));
    }
  };

  const handleAddTemplate = () => {
    const newT: SessionTemplate = {
      id: `t-custom-${Date.now()}`,
      dayOfWeek: 2, // Default Salı
      startTime: '14:00',
      durationMinutes: 40,
      type: 'ozel',
      therapyCategory: 'Özel Eğitim',
    };
    setTemplates((prev) => [...prev, newT]);
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  const handleUpdateTemplate = (id: string, updates: Partial<SessionTemplate>) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
  };

  const handleSave = () => {
    const updatedConfig: ProgramConfig = {
      childName,
      sessionFee,
      workingDays,
      offDays,
      templates,
    };
    onSaveConfig(updatedConfig);
    onClose();
  };

  return (
    <div className="sheet-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-200">
      <div className="sheet-panel bg-white dark:bg-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <AppLogo size="sm" variant="badge" />
            <div>
              <div className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                Sistem Konfigürasyonu
              </div>
              <h3 className="font-bold text-base sm:text-lg">Program ve Haftalık Seans Ayarları</h3>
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
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {/* General Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Öğrenci / Çocuk Adı
              </label>
              <input
                type="text"
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Özel Seans Başı Ücret (TL)
              </label>
              <input
                type="number"
                value={sessionFee}
                onChange={(e) => setSessionFee(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>

          {/* Working Days Setup */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              Haftalık Çalışma Günleri
            </label>
            <div className="flex flex-wrap gap-2">
              {DAY_NAMES_TR.map((dayName, idx) => {
                const isWorking = workingDays.includes(idx);
                return (
                  <button
                    key={dayName}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border ${
                      isWorking
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs'
                        : 'bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    <span>{dayName}</span>
                    <span className="text-[10px] opacity-80">
                      ({isWorking ? 'Çalışma' : 'Tatil'})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Session Templates */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Haftalık Düzenli Seans Programı
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Her hafta otomatik olarak takvime eklenecek tekrarlayan seans saatleri.
                </p>
              </div>

              <button
                onClick={handleAddTemplate}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 transition flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Seans Ekle</span>
              </button>
            </div>

            {hasAnyTemplateConflict && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/70 border-2 border-rose-400 dark:border-rose-600 rounded-xl text-rose-900 dark:text-rose-100 flex items-start gap-2.5 text-xs shadow-xs animate-in fade-in">
                <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-black text-sm block">⚠️ Haftalık Şablon Ders Çakışması!</span>
                  <p className="font-medium text-rose-800 dark:text-rose-200">
                    Aynı güne ait aynı saatte birden fazla tekrarlayan ders tanımlanmış. Lütfen çakışan saatleri kontrol ediniz.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {templates.map((t) => {
                const conflict = templateConflicts[t.id];
                const hasConflict = conflict?.hasConflict;

                return (
                <div
                  key={t.id}
                  className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-2 items-center transition-all ${
                    hasConflict
                      ? 'bg-rose-50/70 dark:bg-rose-950/50 border-rose-400 dark:border-rose-600 ring-2 ring-rose-400/50 border-l-4 border-l-rose-600'
                      : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {/* Day Picker */}
                  <div className="sm:col-span-3">
                    <select
                      value={t.dayOfWeek}
                      onChange={(e) =>
                        handleUpdateTemplate(t.id, { dayOfWeek: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100"
                    >
                      {DAY_NAMES_TR.map((dayName, idx) => (
                        <option key={idx} value={idx}>
                          {dayName}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Time */}
                  <div className="sm:col-span-2">
                    <input
                      type="time"
                      value={t.startTime}
                      onChange={(e) =>
                        handleUpdateTemplate(t.id, { startTime: e.target.value })
                      }
                      className={`w-full px-2 py-1.5 bg-white dark:bg-slate-800 border rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 ${
                        hasConflict
                          ? 'border-rose-500 ring-1 ring-rose-400'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    />
                  </div>

                  {/* Type */}
                  <div className="sm:col-span-3">
                    <select
                      value={t.type}
                      onChange={(e) =>
                        handleUpdateTemplate(t.id, { type: e.target.value as SessionType })
                      }
                      className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold text-white border-none ${
                        t.type === 'raporlu' ? 'bg-emerald-600' : 'bg-blue-600'
                      }`}
                    >
                      <option value="raporlu">🩺 Raporlu Seans</option>
                      <option value="ozel">💸 Özel Ücretli</option>
                    </select>
                  </div>

                  {/* Therapy Category */}
                  <div className="sm:col-span-3">
                    <select
                      value={t.therapyCategory || ''}
                      onChange={(e) =>
                        handleUpdateTemplate(t.id, { therapyCategory: e.target.value })
                      }
                      className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-medium"
                    >
                      {DEFAULT_THERAPY_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.icon} {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Delete button */}
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      onClick={() => handleDeleteTemplate(t.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Bu dersin ücreti (sadece özel dersler) */}
                  {t.type === 'ozel' && (
                    <div className="sm:col-span-12 flex flex-wrap items-center gap-2 text-xs">
                      <label className="font-bold text-slate-600 dark:text-slate-300">Bu dersin ücreti (₺):</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={t.fee ?? ''}
                        placeholder={String(sessionFee)}
                        onChange={(e) => {
                          const v = e.target.value;
                          // Yeni ücret bugünden itibaren geçerli olur; geçmiş dersler eski ücretle kalır
                          const today = new Date();
                          const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                          handleUpdateTemplate(
                            t.id,
                            v === '' ? { fee: undefined, feeFrom: undefined } : { fee: Number(v), feeFrom: todayStr }
                          );
                        }}
                        className="w-28 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100"
                      />
                      <span className="text-slate-500 dark:text-slate-400">
                        {t.fee === undefined
                          ? `Boşsa genel ücret (${sessionFee} ₺)`
                          : t.feeFrom
                          ? `${t.feeFrom.split('-').reverse().join('.')} tarihinden itibaren`
                          : 'Tüm tarihler için'}
                      </span>
                    </div>
                  )}

                  {/* Conflict Notice */}
                  {hasConflict && (
                    <div className="sm:col-span-12 p-2 bg-rose-100/90 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 rounded-lg text-xs text-rose-950 dark:text-rose-100 flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>⚠️ {conflict.message}</span>
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition border border-slate-200 dark:border-slate-700"
          >
            İptal
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>Kaydet ve Uygula</span>
          </button>
        </div>
      </div>
    </div>
  );
};
