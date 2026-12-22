import React, { useEffect, useMemo, useState } from 'react';
import { X, ClipboardCheck, CalendarPlus, MessageCircle, History, FileClock, Undo2, ChevronLeft, Copy } from 'lucide-react';
import { AttendanceStatus, DateRangeSummary, DayOverride, MonthlyPaymentRecord, ProgramConfig, ReportDocument } from '../types';
import { MONTH_NAMES_TR } from '../data/initialData';
import { calculateRangeSummary, formatDateKey, formatTurkishDateKey, getSessionsForDate, getStatusReasonLabel, parseDateKey } from '../utils/dateUtils';
import { BackupInfo, RestoreItem, listBackups, readBackup, restoreBackup } from '../lib/database';
import { DatedSession, buildIcs, buildShareText, longDate, sessionTypeLabel, upcomingSessions } from '../utils/toolsUtils';

export const primaryBtn =
  'w-full min-h-11 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-50 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default';
export const secondaryBtn =
  'min-h-11 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer';
export const fieldCls =
  'w-full h-11 px-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100';
export const mutedCls = 'text-xs text-slate-600 dark:text-slate-300 leading-relaxed';

export const Sheet: React.FC<{ title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }> = ({
  title,
  icon,
  onClose,
  children,
  footer,
}) => (
  <div className="sheet-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-200">
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="sheet-panel bg-white dark:bg-slate-800 rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden"
    >
      <div className="bg-blue-600 text-white p-4 flex items-center gap-3">
        <div className="p-2 bg-white/20 rounded-xl shrink-0">{icon}</div>
        <h3 className="font-extrabold text-base sm:text-lg flex-1 min-w-0">{title}</h3>
        <button type="button" onClick={onClose} aria-label="Kapat" className="p-2.5 hover:bg-blue-700 rounded-lg cursor-pointer shrink-0">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-4 overflow-y-auto flex-1 space-y-3">{children}</div>
      {footer && <div className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-2">{footer}</div>}
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// Hızlı yoklama

export const QuickAttendanceModal: React.FC<{
  items: DatedSession[];
  onMark: (items: { dateStr: string; sessionId: string }[], status: AttendanceStatus) => void;
  onClose: () => void;
}> = ({ items, onMark, onClose }) => {
  const [last, setLast] = useState<{ marks: { dateStr: string; sessionId: string }[]; label: string } | null>(null);

  const mark = (list: DatedSession[], status: AttendanceStatus, label: string) => {
    const marks = list.map((i) => ({ dateStr: i.dateStr, sessionId: i.session.id }));
    onMark(marks, status);
    setLast({ marks, label });
  };

  return (
    <Sheet
      title="Hızlı Yoklama"
      icon={<ClipboardCheck className="w-5 h-5" />}
      onClose={onClose}
      footer={
        last || items.length > 1 ? (
          <>
            {last && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 dark:bg-slate-900 pl-3 pr-1 py-1" role="status">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{last.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    onMark(last.marks, 'bekliyor');
                    setLast(null);
                  }}
                  className="min-h-10 px-3 text-sm font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Undo2 className="w-4 h-4" /> Geri al
                </button>
              </div>
            )}
            {items.length > 1 && (
              <button
                type="button"
                className={primaryBtn}
                onClick={() => {
                  if (window.confirm(`Listedeki ${items.length} dersin hepsi "Katıldı" olarak işaretlensin mi?`)) {
                    mark(items, 'katildi', `${items.length} ders: Katıldı`);
                  }
                }}
              >
                Hepsine katıldı ({items.length} ders)
              </button>
            )}
          </>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm font-semibold text-slate-700 dark:text-slate-200">Tüm geçmiş derslerin yoklaması girilmiş.</p>
      ) : (
        <>
          <p className={mutedCls}>
            Saati geçmiş ama yoklaması girilmemiş dersler. Gelmedi veya İptal seçilen özel ders aylık ücretten düşer.
          </p>
          <ul className="space-y-2">
            {items.map((item) => {
              const { dateStr, session: s } = item;
              const label = `${longDate(dateStr)} ${s.time}`;
              return (
                <li key={`${dateStr}-${s.id}`} className="border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{label}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mb-2">
                    {sessionTypeLabel(s)}
                    {s.therapyType ? `, ${s.therapyType}` : ''}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['katildi', 'Katıldı', 'bg-emerald-700 hover:bg-emerald-800 text-white'],
                        ['gelmedi', 'Gelmedi', 'bg-rose-100 hover:bg-rose-200 text-rose-900 dark:bg-rose-950 dark:text-rose-200'],
                        ['iptal', 'İptal', 'bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100'],
                      ] as const
                    ).map(([status, text, cls]) => (
                      <button
                        key={status}
                        type="button"
                        aria-label={`${label}: ${text}`}
                        onClick={() => mark([item], status, `${label}: ${text}`)}
                        className={`min-h-11 rounded-lg text-sm font-bold transition active:scale-95 cursor-pointer ${cls}`}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
};

// ---------------------------------------------------------------------------
// Telefon takvimine aktarma

export const CalendarExportModal: React.FC<{
  config: ProgramConfig;
  overrides: Record<string, DayOverride>;
  onClose: () => void;
}> = ({ config, overrides, onClose }) => {
  const [days, setDays] = useState(30);
  const [reminder, setReminder] = useState(60);
  const [done, setDone] = useState(false);
  const items = useMemo(() => upcomingSessions(days, config, overrides), [days, config, overrides]);

  const download = () => {
    const url = URL.createObjectURL(new Blob([buildIcs(items, config, reminder)], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `reha-takip-${formatDateKey(new Date())}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    setDone(true);
  };

  return (
    <Sheet
      title="Telefon Takvimine Aktar"
      icon={<CalendarPlus className="w-5 h-5" />}
      onClose={onClose}
      footer={
        <button type="button" className={primaryBtn} disabled={!items.length} onClick={download}>
          <CalendarPlus className="w-4 h-4" /> {items.length} dersi takvim dosyası olarak indir
        </button>
      }
    >
      <label className="block space-y-1">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Hangi dersler</span>
        <select className={fieldCls} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Önümüzdeki 1 hafta</option>
          <option value={30}>Önümüzdeki 1 ay</option>
          <option value={90}>Önümüzdeki 3 ay</option>
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Hatırlatma</span>
        <select className={fieldCls} value={reminder} onChange={(e) => setReminder(Number(e.target.value))}>
          <option value={30}>30 dakika önce</option>
          <option value={60}>1 saat önce</option>
          <option value={120}>2 saat önce</option>
          <option value={1440}>1 gün önce</option>
          <option value={0}>Hatırlatma olmasın</option>
        </select>
      </label>
      <p className={mutedCls}>
        {done ? 'Dosya indirildi. ' : ''}İnen dosyayı açıp takviminize ekleyin. Program sonradan değişirse takvim kendiliğinden güncellenmez: dosyayı
        yeniden indirip ekleyin, iptal olan dersi de takvimden elle silin.
      </p>
    </Sheet>
  );
};

// ---------------------------------------------------------------------------
// WhatsApp özeti

export const ShareSummaryModal: React.FC<{
  monthKey: string;
  config: ProgramConfig;
  overrides: Record<string, DayOverride>;
  monthlyPayments: Record<string, MonthlyPaymentRecord>;
  onClose: () => void;
}> = ({ monthKey, config, overrides, monthlyPayments, onClose }) => {
  const [fee, setFee] = useState(true);
  const [list, setList] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    const summary: DateRangeSummary = calculateRangeSummary(
      `${monthKey}-01`,
      formatDateKey(new Date(y, m, 0)),
      config,
      overrides,
      monthlyPayments
    );
    return buildShareText(monthKey, summary, config, overrides, { fee, list });
  }, [monthKey, config, overrides, monthlyPayments, fee, list]);

  return (
    <Sheet
      title="WhatsApp'tan Paylaş"
      icon={<MessageCircle className="w-5 h-5" />}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            className={secondaryBtn}
            onClick={() =>
              navigator.clipboard?.writeText(text).then(
                () => setCopied(true),
                () => window.alert('Metin kopyalanamadı.')
              )
            }
          >
            <Copy className="w-4 h-4" /> {copied ? 'Kopyalandı' : 'Kopyala'}
          </button>
          <a className={primaryBtn} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="w-4 h-4" /> WhatsApp'ı aç
          </a>
        </div>
      }
    >
      {(
        [
          ['Ücret bilgisi olsun', fee, setFee],
          ['Ders listesi olsun', list, setList],
        ] as const
      ).map(([label, value, set]) => (
        <label key={label} className="flex items-center gap-3 min-h-11 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer">
          <input
            type="checkbox"
            className="w-5 h-5 accent-blue-600"
            checked={value}
            onChange={(e) => {
              set(e.target.checked);
              setCopied(false);
            }}
          />
          {label}
        </label>
      ))}
      <pre className="whitespace-pre-wrap break-words font-sans text-sm text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
        {text}
      </pre>
      <p className={mutedCls}>Mesajın kime gideceğini WhatsApp'ta siz seçersiniz.</p>
    </Sheet>
  );
};

// ---------------------------------------------------------------------------
// Yedekten geri alma

const PAYMENT_LABEL: Record<string, string> = { odendi: 'Ödendi', kismi: 'Kısmi ödendi', bekliyor: 'Ödeme bekliyor' };

/** Kayıtlar alan sırasından ve kayıt zamanından bağımsız karşılaştırılır. */
function stable(v: any): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .filter((k) => k !== 'updatedAt')
      .sort()
      .map((k) => `${k}:${stable(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

function describeDay(dateStr: string, config: ProgramConfig, overrides: Record<string, DayOverride>): string {
  const { sessions, isOffDay, isCustomOffReason } = getSessionsForDate(parseDateKey(dateStr), config, overrides);
  if (isOffDay) return isCustomOffReason || 'Kapalı';
  if (!sessions.length) return 'Ders yok';
  return sessions.map((s) => `${s.time} ${sessionTypeLabel(s)} (${getStatusReasonLabel(s.status).shortLabel})`).join(', ');
}

interface Change extends RestoreItem {
  title: string;
  now: string;
  then: string;
}

function backupTitle(b: BackupInfo): string {
  const day = `${longDate(b.name.slice(0, 10))} ${b.name.slice(0, 4)}`;
  if (b.name.length === 10) return day;
  const t = new Date(b.modified);
  return `${day}, ${t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`;
}

export const BackupModal: React.FC<{
  config: ProgramConfig;
  overrides: Record<string, DayOverride>;
  monthlyPayments: Record<string, MonthlyPaymentRecord>;
  documents: ReportDocument[];
  onClose: () => void;
}> = ({ config, overrides, monthlyPayments, documents, onClose }) => {
  const [backups, setBackups] = useState<BackupInfo[] | null>(null);
  const [selected, setSelected] = useState<BackupInfo | null>(null);
  const [data, setData] = useState<any>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadList = () =>
    listBackups().then(
      (l) => setBackups([...l].reverse()),
      (e) => setError(e.message)
    );
  useEffect(() => {
    loadList();
  }, []);

  const open = async (b: BackupInfo) => {
    setError('');
    setMessage('');
    setChecked(new Set());
    setData(null);
    setSelected(b);
    try {
      setData(await readBackup(b.name));
    } catch (e: any) {
      setError(e.message);
      setSelected(null);
    }
  };

  const changes: Change[] = useMemo(() => {
    if (!data) return [];
    const bOver = (data.overrides || {}) as Record<string, DayOverride>;
    const bPay = (data.monthlyPayments || {}) as Record<string, MonthlyPaymentRecord>;
    const bConfig = data.config as ProgramConfig | undefined;
    const out: Change[] = [];
    if (bConfig?.templates && stable(bConfig) !== stable(config)) {
      const d = (c: ProgramConfig) => `Haftada ${c.templates.length} ders, genel ücret ${c.sessionFee} TL`;
      out.push({ collection: 'config', id: 'main', title: 'Haftalık program ve ücretler', now: d(config), then: d(bConfig) });
    }
    const keys = (a: object, b: object) => [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().reverse();
    for (const id of keys(overrides, bOver)) {
      if (stable(overrides[id]) === stable(bOver[id])) continue;
      out.push({
        collection: 'overrides',
        id,
        title: longDate(id),
        now: describeDay(id, config, overrides),
        // Yalnızca bu gün geri alınırsa görünecek hâli
        then: describeDay(id, config, bOver[id] ? { ...overrides, [id]: bOver[id] } : without(overrides, id)),
      });
    }
    for (const id of keys(monthlyPayments, bPay)) {
      if (stable(monthlyPayments[id]) === stable(bPay[id])) continue;
      const [y, m] = id.split('-').map(Number);
      const d = (p?: MonthlyPaymentRecord) => (p ? `${PAYMENT_LABEL[p.status] || p.status}, ${p.paidAmount} TL` : 'Kayıt yok');
      out.push({ collection: 'monthlyPayments', id, title: `${MONTH_NAMES_TR[m - 1]} ${y} ödemesi`, now: d(monthlyPayments[id]), then: d(bPay[id]) });
    }
    const bDocs = (data.documents?.main?.items || []) as ReportDocument[];
    if (stable(documents) !== stable(bDocs)) {
      const d = (l: ReportDocument[]) => l.map((x) => `${x.name} (${formatTurkishDateKey(x.endDate)})`).join(', ') || 'Belge yok';
      out.push({ collection: 'documents', id: 'main', title: 'Rapor ve belgeler', now: d(documents), then: d(bDocs) });
    }
    return out;
  }, [data, config, overrides, monthlyPayments, documents]);

  const key = (c: RestoreItem) => `${c.collection}/${c.id}`;
  const chosen = changes.filter((c) => checked.has(key(c)));

  const restore = async () => {
    if (!selected || !chosen.length) return;
    if (!window.confirm(`Seçtiğiniz ${chosen.length} kayıt yedekteki hâline dönsün mü? Şu anki hâli de ayrıca yedeklenir.`)) return;
    setBusy(true);
    try {
      await restoreBackup(selected.name, chosen.map(({ collection, id }) => ({ collection, id })));
      setMessage(`${chosen.length} kayıt geri alındı. Önceki hâli de listeye yedek olarak eklendi.`);
      setSelected(null);
      setData(null);
      await loadList();
    } catch {
      // hata mesajı kayıt sırasında gösterildi
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Yedekten Geri Al"
      icon={<History className="w-5 h-5" />}
      onClose={onClose}
      footer={
        selected && changes.length > 0 ? (
          <button type="button" className={primaryBtn} disabled={!chosen.length || busy} onClick={restore}>
            {busy ? 'Geri alınıyor…' : chosen.length ? `Seçilen ${chosen.length} kaydı geri al` : 'Geri alınacakları seçin'}
          </button>
        ) : undefined
      }
    >
      {error && (
        <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
          {message}
        </p>
      )}

      {!selected && (
        <>
          <p className={mutedCls}>
            Her gün, o günün ilk değişikliğinden hemen önce yedek alınır. Bir yedeğe dokununca bugünkünden farkını görürsünüz; hiçbir şey hemen
            değişmez.
          </p>
          {!backups && !error && <p className="py-6 text-center text-sm text-slate-600 dark:text-slate-300">Yükleniyor…</p>}
          {backups?.length === 0 && <p className="py-6 text-center text-sm font-semibold text-slate-700 dark:text-slate-200">Henüz yedek yok.</p>}
          <ul className="space-y-2">
            {backups?.map((b) => (
              <li key={b.name}>
                <button
                  type="button"
                  onClick={() => open(b)}
                  className="w-full min-h-12 text-left px-3 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white cursor-pointer"
                >
                  {backupTitle(b)}
                  {b.name.length > 10 && <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">Geri almadan önceki hâl</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {selected && (
        <>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setData(null);
            }}
            className="min-h-11 -ml-1 flex items-center gap-1 text-sm font-bold text-blue-700 dark:text-blue-300 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Yedek listesi
          </button>
          <h4 className="text-base font-extrabold text-slate-900 dark:text-white">{backupTitle(selected)}</h4>
          {!data && <p className="py-6 text-center text-sm text-slate-600 dark:text-slate-300">Yükleniyor…</p>}
          {data && changes.length === 0 && (
            <p className="py-6 text-center text-sm font-semibold text-slate-700 dark:text-slate-200">Bu yedek şu anki kayıtlarla aynı.</p>
          )}
          {changes.length > 0 && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className={mutedCls}>{changes.length} kayıt farklı. Geri almak istediklerinizi seçin.</p>
                <button
                  type="button"
                  className="min-h-11 px-2 text-sm font-bold text-blue-700 dark:text-blue-300 cursor-pointer shrink-0"
                  onClick={() => setChecked(chosen.length === changes.length ? new Set() : new Set(changes.map(key)))}
                >
                  {chosen.length === changes.length ? 'Seçimi kaldır' : 'Hepsini seç'}
                </button>
              </div>
              <ul className="space-y-2">
                {changes.map((c) => (
                  <li key={key(c)}>
                    <label className="flex gap-3 border border-slate-200 dark:border-slate-700 rounded-xl p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        className="w-5 h-5 mt-0.5 accent-blue-600 shrink-0"
                        checked={checked.has(key(c))}
                        onChange={(e) => {
                          const n = new Set(checked);
                          if (e.target.checked) n.add(key(c));
                          else n.delete(key(c));
                          setChecked(n);
                        }}
                      />
                      <span className="min-w-0 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                        <span className="block text-sm font-bold text-slate-900 dark:text-white">{c.title}</span>
                        {c.now === c.then ? (
                          <span className="block">Not veya ayrıntı farklı: {c.now}</span>
                        ) : (
                          <>
                            <span className="block">
                              <b>Şimdi:</b> {c.now}
                            </span>
                            <span className="block">
                              <b>Yedekte:</b> {c.then}
                            </span>
                          </>
                        )}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Sheet>
  );
};

function without(o: Record<string, DayOverride>, id: string) {
  const { [id]: _removed, ...rest } = o;
  return rest;
}

// ---------------------------------------------------------------------------
// Raporlar sekmesindeki araç düğmeleri

export type ToolName = 'attendance' | 'calendar' | 'share' | 'backup' | 'documents';

export const ToolsCard: React.FC<{ pendingCount: number; onOpen: (t: ToolName) => void }> = ({ pendingCount, onOpen }) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-xs">
    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mb-3">Araçlar</h2>
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
      {(
        [
          ['documents', 'Rapor ve belgeler', FileClock],
          ['attendance', pendingCount ? `Hızlı yoklama (${pendingCount})` : 'Hızlı yoklama', ClipboardCheck],
          ['calendar', 'Telefon takvimi', CalendarPlus],
          ['share', "WhatsApp'tan paylaş", MessageCircle],
          ['backup', 'Yedekten geri al', History],
        ] as const
      ).map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          onClick={() => onOpen(id)}
          className={`${id === 'documents' ? 'col-span-2 sm:col-span-1 ' : ''}min-h-16 px-2 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer`}
        >
          <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <span className="text-center">{label}</span>
        </button>
      ))}
    </div>
  </div>
);

export const PendingAttendanceBanner: React.FC<{ count: number; onOpen: () => void }> = ({ count, onOpen }) =>
  count === 0 ? null : (
    <button
      type="button"
      onClick={onOpen}
      className="w-full min-h-12 px-4 py-2.5 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition"
    >
      <ClipboardCheck className="w-5 h-5 shrink-0" />
      <span className="flex-1 text-sm font-bold">{count} dersin yoklaması girilmemiş</span>
      <span className="text-sm font-extrabold underline shrink-0">Yoklama gir</span>
    </button>
  );
