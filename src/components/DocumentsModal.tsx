import React, { useState } from 'react';
import { FileClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { ReportDocument } from '../types';
import { formatTurkishDateKey, parseDateKey } from '../utils/dateUtils';
import { Sheet, fieldCls, mutedCls, primaryBtn, secondaryBtn } from './ToolModals';

const PRESETS = ['RAM raporu', 'Sağlık kurulu raporu'];

export function daysUntil(dateStr: string): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parseDateKey(dateStr).getTime() - today.getTime()) / 86400000);
}

export function remainingText(days: number): string {
  if (days < 0) return `Süresi ${-days} gün önce doldu`;
  if (days === 0) return 'Bugün son gün';
  return `${days} gün kaldı`;
}

const tone = (days: number) =>
  days <= 30
    ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100'
    : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100';

const byEnd = (a: ReportDocument, b: ReportDocument) => a.endDate.localeCompare(b.endDate);

/** Ana sayfa uyarısı: bitişine 60 gün ve daha az kalan belgeler. */
export const DocumentAlerts: React.FC<{ documents: ReportDocument[]; onOpen: () => void }> = ({ documents, onOpen }) => (
  <>
    {documents
      .filter((d) => daysUntil(d.endDate) <= 60)
      .sort(byEnd)
      .map((d) => {
        const days = daysUntil(d.endDate);
        return (
          <button
            key={d.id}
            type="button"
            onClick={onOpen}
            className={`w-full min-h-12 px-4 py-2.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition ${tone(days)}`}
          >
            <FileClock className="w-5 h-5 shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-bold break-words">
                {d.name}: {remainingText(days)}
              </span>
              <span className="block text-xs font-medium">Bitiş tarihi {formatTurkishDateKey(d.endDate)}</span>
            </span>
            <span className="text-sm font-extrabold underline shrink-0">Aç</span>
          </button>
        );
      })}
  </>
);

export const DocumentsModal: React.FC<{
  documents: ReportDocument[];
  onSave: (documents: ReportDocument[]) => Promise<boolean>;
  onClose: () => void;
}> = ({ documents, onSave, onClose }) => {
  const [draft, setDraft] = useState<ReportDocument | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (list: ReportDocument[]) => {
    setBusy(true);
    const ok = await onSave(list);
    setBusy(false);
    if (ok) setDraft(null);
  };

  const startNew = () => {
    const name = PRESETS.find((p) => !documents.some((d) => d.name === p)) || '';
    setDraft({ id: `belge-${Date.now()}`, name, endDate: '' });
  };

  return (
    <Sheet title="Rapor ve Belgeler" icon={<FileClock className="w-5 h-5" />} onClose={onClose}>
      {draft ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const name = draft.name.trim();
            if (!name || !draft.endDate) return;
            const item: ReportDocument = { ...draft, name, note: draft.note?.trim() || undefined };
            save(documents.some((d) => d.id === item.id) ? documents.map((d) => (d.id === item.id ? item : d)) : [...documents, item]);
          }}
        >
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Belge adı</span>
            <input
              className={fieldCls}
              list="belge-adlari"
              required
              maxLength={80}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <datalist id="belge-adlari">
              {PRESETS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Bitiş tarihi</span>
            <input
              type="date"
              className={fieldCls}
              required
              min="2020-01-01"
              max="2050-12-31"
              value={draft.endDate}
              onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Not (isteğe bağlı)</span>
            <input className={fieldCls} maxLength={200} value={draft.note || ''} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
          <div className="flex gap-2 pt-1">
            <button type="button" className={secondaryBtn} onClick={() => setDraft(null)}>
              Vazgeç
            </button>
            <button type="submit" className={primaryBtn} disabled={busy}>
              {busy ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className={mutedCls}>
            Bitişine 60 gün kala ana sayfada sarı, 30 gün kala kırmızı uyarı çıkar. Belge yenilenince buradan yeni bitiş tarihini girin.
          </p>
          <ul className="space-y-2">
            {[...documents].sort(byEnd).map((d) => {
              const days = daysUntil(d.endDate);
              return (
                <li
                  key={d.id}
                  className={`flex items-center gap-1 border rounded-xl pl-3 pr-1 py-2 ${
                    days <= 60 ? tone(days) : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold break-words">{d.name}</div>
                    <div className="text-xs">
                      {formatTurkishDateKey(d.endDate)}, {remainingText(days).toLocaleLowerCase('tr-TR')}
                    </div>
                    {d.note && <div className="text-xs break-words mt-0.5">{d.note}</div>}
                  </div>
                  <button type="button" aria-label={`${d.name}: düzenle`} onClick={() => setDraft(d)} className="p-3 cursor-pointer shrink-0">
                    <Pencil className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`${d.name}: sil`}
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`"${d.name}" listeden silinsin mi?`)) save(documents.filter((x) => x.id !== d.id));
                    }}
                    className="p-3 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className={primaryBtn} onClick={startNew}>
            <Plus className="w-4 h-4" /> Belge ekle
          </button>
        </>
      )}
    </Sheet>
  );
};
