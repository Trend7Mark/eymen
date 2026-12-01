import React, { useMemo, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { AppState } from '../state/useAppState';
import { MakeupPoolItem, calculateRangeSummary, formatDateKey, formatTurkishDateKey, getMakeupPoolSessions, getSessionsForDate, parseDateKey } from '../utils/dateUtils';
import { MONTH_NAMES_TR, DEFAULT_THERAPY_CATEGORIES, getTherapyIcon } from '../data/initialData';
import { Button, Card, Empty, Field, Pill, SectionTitle, Sheet, inputClass } from '../ui/kit';
import { STATUS_META } from '../ui/meta';

interface Props {
  app: AppState;
  requireLogin: (reason: string, then?: () => void) => void;
}

export const MakeupScreen: React.FC<Props> = ({ app, requireLogin }) => {
  const pool = useMemo(() => getMakeupPoolSessions(app.config, app.overrides), [app.config, app.overrides]);
  const now = new Date();
  const done = useMemo(
    () =>
      calculateRangeSummary(formatDateKey(new Date(now.getFullYear(), now.getMonth(), 1)), formatDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)), app.config, app.overrides)
        .crossMonthMakeups || [],
    [app.config, app.overrides]
  );
  const [plan, setPlan] = useState<MakeupPoolItem | null>(null);
  const [skip, setSkip] = useState<MakeupPoolItem | null>(null);

  return (
    <div className="anim-screen">
      <div className="px-1 pt-2 pb-4">
        <p className="text-sm font-bold text-muted">Kaçan raporlu dersler</p>
        <h1 className="text-[28px] leading-tight font-black">Telafiler</h1>
      </div>

      <div className="rounded-3xl p-4 bg-lilac-soft text-ink-2 text-sm leading-relaxed">
        <p className="font-extrabold text-lilac mb-1">Nasıl çalışır?</p>
        Raporlu bir ders <b>gelmedi, iptal, hastalık</b> gibi işaretlenirse buraya düşer. <b>Resmi tatile</b> denk gelen raporlu dersler ise aynı ay içinde
        sonraki ücretli dersin yerine kendiliğinden telafi olarak yazılır.
      </div>

      <SectionTitle>Bekleyen ({pool.length})</SectionTitle>
      {pool.length === 0 ? (
        <Card>
          <Empty emoji="🎉" title="Bekleyen telafi yok" text="Tüm raporlu dersler tamam." />
        </Card>
      ) : (
        <div className="space-y-3">
          {pool.map((item) => {
            const st = STATUS_META[item.session.status];
            return (
              <Card key={`${item.dateStr}-${item.session.id}`}>
                <div className="flex items-start gap-3">
                  <div className="h-12 w-12 shrink-0 rounded-2xl bg-lilac-soft flex items-center justify-center text-2xl">{getTherapyIcon(item.session.therapyType)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-black">{formatTurkishDateKey(item.dateStr)}</p>
                    <p className="text-sm font-semibold text-ink-2 truncate">
                      {item.session.time} · {item.session.therapyType || 'Özel Eğitim'}
                    </p>
                    <Pill tone={st.tone} className="mt-1.5">
                      {st.emoji} {st.label}
                    </Pill>
                  </div>
                </div>
                <div className="grid grid-cols-[2fr_1fr] gap-2 mt-3">
                  <Button
                    icon={<CalendarPlus className="w-5 h-5" />}
                    onClick={() => (app.authenticated ? setPlan(item) : requireLogin('Telafi planlamak için giriş yapın.', () => setPlan(item)))}
                  >
                    Telafi planla
                  </Button>
                  <Button variant="outline" onClick={() => (app.authenticated ? setSkip(item) : requireLogin('Bu işlem için giriş yapın.'))}>
                    Gerek yok
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <SectionTitle>{MONTH_NAMES_TR[now.getMonth()]} ayında yapılan telafiler</SectionTitle>
      {done.length === 0 ? (
        <Card>
          <p className="text-sm font-bold text-muted text-center py-3">Bu ay telafi dersi yok.</p>
        </Card>
      ) : (
        <Card pad={false} className="divide-y divide-line">
          {done.map((m, i) => (
            <div key={i} className="px-4 py-3">
              <p className="font-extrabold">
                {formatTurkishDateKey(m.makeupDateStr)} <span className="text-muted font-bold">· {m.time}</span>
              </p>
              <p className="text-sm text-ink-2">
                {m.therapyType || 'Özel Eğitim'}
                {m.originalDateStr ? ` — ${formatTurkishDateKey(m.originalDateStr)} dersinin yerine` : ''}
              </p>
            </div>
          ))}
        </Card>
      )}

      <PlanSheet item={plan} app={app} onClose={() => setPlan(null)} />

      <Sheet
        open={!!skip}
        onClose={() => setSkip(null)}
        title="Telafiye gerek yok mu?"
        subtitle={skip ? `${formatTurkishDateKey(skip.dateStr)} ${skip.session.time} dersi listeden çıkarılacak.` : ''}
        footer={
          <div className="flex gap-2.5">
            <Button variant="outline" className="flex-1" onClick={() => setSkip(null)}>
              Vazgeç
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={async () => {
                if (skip) await app.resolveMakeup(skip.dateStr, skip.session.id);
                setSkip(null);
              }}
            >
              Listeden çıkar
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-2">Örneğin telafi başka bir yolla yapıldıysa ya da kurum telafi vermeyecekse bunu seçin.</p>
      </Sheet>
    </div>
  );
};

/** İlk uygun (açık) günü bulur: yarından itibaren 30 gün içinde. */
function nextOpenDay(app: AppState): string {
  const d = new Date();
  for (let i = 1; i <= 30; i++) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    if (!getSessionsForDate(x, app.config, app.overrides).isOffDay) return formatDateKey(x);
  }
  return formatDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
}

const PlanSheet: React.FC<{ item: MakeupPoolItem | null; app: AppState; onClose: () => void }> = ({ item, app, onClose }) => {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('14:00');
  const [therapy, setTherapy] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastKey, setLastKey] = useState('');

  const key = item ? `${item.dateStr}-${item.session.id}` : '';
  if (item && key !== lastKey) {
    setLastKey(key);
    setDate(nextOpenDay(app));
    setTime(item.session.time || '14:00');
    setTherapy(item.session.therapyType || 'Özel Eğitim');
    setNote('');
  }

  const target = date ? getSessionsForDate(parseDateKey(date), app.config, app.overrides) : null;
  const clash = target?.sessions.find((s) => s.time === time);
  const therapies = Array.from(new Set([...DEFAULT_THERAPY_CATEGORIES.map((c) => c.name), ...app.config.templates.map((t) => t.therapyCategory || ''), therapy].filter(Boolean)));

  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title="Telafi planla"
      subtitle={item ? `${formatTurkishDateKey(item.dateStr)} · ${item.session.time} dersi için` : ''}
      footer={
        <Button
          block
          size="lg"
          disabled={busy || !date}
          onClick={async () => {
            if (!item) return;
            setBusy(true);
            const ok = await app.scheduleMakeup(item.dateStr, item.session.id, date, time, therapy, note);
            setBusy(false);
            if (ok) onClose();
          }}
        >
          {busy ? 'Kaydediliyor…' : 'Telafiyi kaydet'}
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Telafi günü">
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {target?.isOffDay && <p className="text-sm font-bold text-peach bg-peach-soft rounded-2xl px-4 py-3">Bu gün kapalı görünüyor; kaydedince ders günü olarak açılır.</p>}
        <Field label="Saat">
          <input type="time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        {clash && (
          <p className="text-sm font-bold text-lilac bg-lilac-soft rounded-2xl px-4 py-3">
            Bu saatte {clash.type === 'ozel' ? 'ücretli bir ders' : 'bir ders'} var ({clash.therapyType}). Kaydedince o ders telafi dersine dönüşür.
          </p>
        )}
        <Field label="Terapi alanı">
          <select className={inputClass} value={therapy} onChange={(e) => setTherapy(e.target.value)}>
            {therapies.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Not (isteğe bağlı)">
          <input className={inputClass} value={note} placeholder="Örn. Hocayla konuşuldu" onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  );
};
