import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, ChevronDown } from 'lucide-react';
import { DaySession, SessionType } from '../types';
import { DEFAULT_THERAPY_CATEGORIES, DAY_NAMES_TR } from '../data/initialData';
import { getSessionsForDate, getTurkishPublicHoliday, isCanceledOrRescheduled, parseDateKey, formatTurkishDateKey } from '../utils/dateUtils';
import { AppState } from '../state/useAppState';
import { Button, Field, Segmented, Sheet, Switch, inputClass, Pill } from './kit';
import { SessionCard, StatusSheet } from './session';
import { STATUS_META, TONE, displayStatus } from './meta';

interface Props {
  dateStr: string | null;
  app: AppState;
  onClose: () => void;
  onRequireLogin: (reason: string) => void;
}

export const DaySheet: React.FC<Props> = ({ dateStr, app, onClose, onRequireLogin }) => {
  const date = dateStr ? parseDateKey(dateStr) : null;
  const computed = useMemo(() => (date ? getSessionsForDate(date, app.config, app.overrides) : null), [dateStr, app.config, app.overrides]);
  const [editing, setEditing] = useState(false);
  const [statusFor, setStatusFor] = useState<string | null>(null);

  useEffect(() => setEditing(false), [dateStr]);

  if (!dateStr || !date || !computed) return null;
  const title = `${date.getDate()} ${formatTurkishDateKey(dateStr).split(' ')[1]} ${DAY_NAMES_TR[date.getDay()]}`;
  const holiday = getTurkishPublicHoliday(date);

  return (
    <Sheet open onClose={onClose} title={title} subtitle={computed.isOffDay ? computed.isCustomOffReason || 'Kapalı gün' : holiday || `${computed.sessions.length} seans`} tall={editing}>
      {editing ? (
        <DayEditor dateStr={dateStr} app={app} initial={computed} onDone={() => setEditing(false)} />
      ) : (
        <div className="space-y-3 pb-2">
          {computed.isOffDay && (
            <div className="rounded-3xl bg-card-2 p-4 text-center">
              <div className="text-3xl mb-1">🌙</div>
              <p className="font-extrabold">{computed.isCustomOffReason || 'Kapalı gün'}</p>
              <p className="text-sm text-muted">Bu gün ders yapılmıyor.</p>
            </div>
          )}
          {!computed.isOffDay && computed.sessions.length === 0 && <p className="text-center text-muted py-6">Bu gün için ders yok.</p>}
          {!computed.isOffDay &&
            computed.sessions.map((s) => (
              <SessionCard
                key={s.id}
                dateStr={dateStr}
                session={s}
                editable={app.authenticated}
                onStatus={(st) => app.setStatus(dateStr, s.id, st)}
                onOpenStatus={() => setStatusFor(s.id)}
              />
            ))}
          {app.overrides[dateStr]?.dayNote && <p className="text-sm text-ink-2 bg-card rounded-2xl p-3">📝 {app.overrides[dateStr]?.dayNote}</p>}
          <Button
            variant="outline"
            block
            className="mt-2"
            onClick={() => (app.authenticated ? setEditing(true) : onRequireLogin('Günü düzenlemek için giriş yapın.'))}
          >
            Günü düzenle
          </Button>
          <StatusSheet
            open={!!statusFor}
            current={computed.sessions.find((s) => s.id === statusFor)?.status}
            onClose={() => setStatusFor(null)}
            onPick={(st) => statusFor && app.setStatus(dateStr, statusFor, st)}
          />
        </div>
      )}
    </Sheet>
  );
};

// ---------------------------------------------------------------- Düzenleyici

const DayEditor: React.FC<{
  dateStr: string;
  app: AppState;
  initial: { sessions: DaySession[]; isOffDay: boolean; isCustomOffReason?: string };
  onDone: () => void;
}> = ({ dateStr, app, initial, onDone }) => {
  const ov = app.overrides[dateStr];
  const [isOff, setIsOff] = useState(initial.isOffDay);
  const [reason, setReason] = useState(initial.isOffDay ? initial.isCustomOffReason || '' : '');
  const [sessions, setSessions] = useState<DaySession[]>(initial.sessions.map((s) => ({ ...s })));
  const [dayNote, setDayNote] = useState(ov?.dayNote || '');
  const [openId, setOpenId] = useState<string | null>(null);
  const [statusFor, setStatusFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const therapyOptions = useMemo(() => {
    const set = new Set(DEFAULT_THERAPY_CATEGORIES.map((c) => c.name));
    app.config.templates.forEach((t) => t.therapyCategory && set.add(t.therapyCategory));
    sessions.forEach((s) => s.therapyType && set.add(s.therapyType));
    ['Fizyoterapi', 'Ergoterapi', 'Duyu Bütünleme', 'Oyun Terapisi'].forEach((x) => set.add(x));
    return Array.from(set);
  }, [app.config.templates, sessions]);

  const patch = (id: string, p: Partial<DaySession>) => setSessions((list) => list.map((s) => (s.id === id ? { ...s, ...p } : s)));

  const add = () => {
    const id = `s-${Date.now()}`;
    setSessions((l) => [...l, { id, time: '14:00', durationMinutes: 40, type: 'ozel', status: 'bekliyor', therapyType: 'Özel Eğitim' }]);
    setOpenId(id);
  };

  const save = async () => {
    setSaving(true);
    const sorted = [...sessions].sort((a, b) => a.time.localeCompare(b.time));
    const ok = await app.saveDay({ dateStr, isOffDay: isOff, isCustomOffReason: isOff ? reason || 'Kapalı' : undefined, dayNote: dayNote || undefined, sessions: sorted }, 'Gün kaydedildi');
    setSaving(false);
    if (ok) onDone();
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="bg-card rounded-3xl shadow-card p-4 space-y-3">
        <Switch checked={!isOff} onChange={(v) => setIsOff(!v)} label="Ders günü" hint={isOff ? 'Gün kapalı: ders yapılmıyor' : 'Gün açık: seanslar aşağıda'} />
        {isOff && (
          <Field label="Kapalı olma nedeni">
            <input className={inputClass} value={reason} placeholder="Örn. Bayram, kurum kapalı, tatil" onChange={(e) => setReason(e.target.value)} />
          </Field>
        )}
      </div>

      {!isOff && (
        <>
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[13px] font-extrabold uppercase tracking-wider text-muted">Seanslar</h3>
            <Button size="sm" variant="soft" onClick={add} icon={<Plus className="w-4 h-4" />}>
              Seans ekle
            </Button>
          </div>
          {sessions.length === 0 && <p className="text-center text-muted text-sm py-4">Seans yok. “Seans ekle” ile ekleyin.</p>}
          {sessions.map((s) => {
            const expanded = openId === s.id;
            const ds = displayStatus(dateStr, s);
            const st = STATUS_META[ds];
            const canceledRaporlu = s.type === 'raporlu' && isCanceledOrRescheduled(s.status);
            return (
              <div key={s.id} className="bg-card rounded-3xl shadow-card">
                <button type="button" onClick={() => setOpenId(expanded ? null : s.id)} className="w-full flex items-center gap-3 p-4 text-left">
                  <span className="text-lg font-black tabular-nums">{s.time}</span>
                  <span className="flex-1 min-w-0 truncate font-semibold text-ink-2">{s.therapyType || 'Özel Eğitim'}</span>
                  <Pill tone={st.tone}>
                    {st.emoji} {st.short}
                  </Pill>
                  <ChevronDown className={`w-5 h-5 text-muted transition ${expanded ? 'rotate-180' : ''}`} />
                </button>
                {expanded && (
                  <div className="px-4 pb-4 space-y-3 border-t border-line pt-3">
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Saat">
                        <input type="time" className={inputClass} value={s.time} onChange={(e) => patch(s.id, { time: e.target.value })} />
                      </Field>
                      <Field label="Süre (dk)">
                        <input
                          type="number"
                          inputMode="numeric"
                          className={inputClass}
                          value={s.durationMinutes ?? 40}
                          onChange={(e) => patch(s.id, { durationMinutes: Number(e.target.value) || 40 })}
                        />
                      </Field>
                    </div>
                    <Field label="Ders türü">
                      <Segmented<SessionType>
                        value={s.type}
                        onChange={(v) => patch(s.id, { type: v })}
                        options={[
                          { value: 'raporlu', label: 'Raporlu' },
                          { value: 'ozel', label: 'Özel' },
                          { value: 'telafi', label: 'Telafi' },
                        ]}
                      />
                    </Field>
                    <Field label="Terapi alanı">
                      <select className={inputClass} value={s.therapyType || 'Özel Eğitim'} onChange={(e) => patch(s.id, { therapyType: e.target.value })}>
                        {therapyOptions.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Durum">
                      <button type="button" onClick={() => setStatusFor(s.id)} className={`${inputClass} flex items-center gap-2 text-left`}>
                        <span>{st.emoji}</span>
                        <span className="flex-1">{st.label}</span>
                        <ChevronDown className="w-4 h-4 text-muted" />
                      </button>
                    </Field>
                    {canceledRaporlu && (
                      <div className={`rounded-2xl p-3 ${TONE.lilac.soft}`}>
                        <Switch
                          checked={s.needsMakeup !== false && !s.isMakeupResolved}
                          onChange={(v) => patch(s.id, { needsMakeup: v, isMakeupResolved: !v })}
                          label="Telafi gerekiyor"
                          hint="Açıksa Telafi listesinde bekler"
                        />
                      </div>
                    )}
                    {s.type === 'ozel' && (
                      <Field label="Bu dersin ücreti (₺)" hint={`Boş bırakılırsa ${app.config.sessionFee} ₺`}>
                        <input
                          type="number"
                          inputMode="numeric"
                          className={inputClass}
                          value={s.feeOverride ?? ''}
                          placeholder={String(app.config.sessionFee)}
                          onChange={(e) => patch(s.id, { feeOverride: e.target.value === '' ? undefined : Number(e.target.value) })}
                        />
                      </Field>
                    )}
                    <Field label="Not">
                      <textarea className={`${inputClass} h-20 py-3 resize-none`} value={s.note || ''} placeholder="Terapistin notu, gözlemler…" onChange={(e) => patch(s.id, { note: e.target.value || undefined })} />
                    </Field>
                    <Button variant="danger" size="sm" icon={<Trash2 className="w-4 h-4" />} onClick={() => setSessions((l) => l.filter((x) => x.id !== s.id))}>
                      Seansı sil
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}

      <Field label="Gün notu">
        <textarea className={`${inputClass} h-20 py-3 resize-none`} value={dayNote} placeholder="Bu güne dair not…" onChange={(e) => setDayNote(e.target.value)} />
      </Field>

      <div className="fixed inset-x-0 bottom-0 z-10 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.875rem)] bg-canvas/95 backdrop-blur border-t border-line sm:absolute sm:rounded-b-[28px]">
        <div className="flex gap-2.5">
          <Button variant="outline" onClick={onDone} className="flex-1">
            Vazgeç
          </Button>
          <Button onClick={save} disabled={saving} className="flex-[2]">
            {saving ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </div>
      </div>

      <StatusSheet
        open={!!statusFor}
        current={sessions.find((s) => s.id === statusFor)?.status}
        onClose={() => setStatusFor(null)}
        onPick={(st) => statusFor && patch(statusFor, { status: st })}
      />
    </div>
  );
};
