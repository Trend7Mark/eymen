import React, { useState } from 'react';
import { Check, X, MoreHorizontal, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AttendanceStatus, DaySession } from '../types';
import { getTherapyIcon } from '../data/initialData';
import { formatTurkishDateKey } from '../utils/dateUtils';
import { Button, Field, Pill, Sheet, inputClass } from './kit';
import { STATUS_CHOICES, STATUS_META, TONE, TYPE_META, displayStatus, sessionTypeOf } from './meta';

// ---------------------------------------------------------------- Seans kartı

interface SessionCardProps {
  dateStr: string;
  session: DaySession;
  editable: boolean;
  onStatus: (s: AttendanceStatus) => void;
  onOpenStatus: () => void;
  compact?: boolean;
}

export const SessionCard: React.FC<SessionCardProps> = ({ dateStr, session, editable, onStatus, onOpenStatus, compact }) => {
  const ds = displayStatus(dateStr, session);
  const st = STATUS_META[ds];
  const type = sessionTypeOf(session);
  const tm = TYPE_META[type];
  const open = ds === 'bekliyor' || ds === 'isaretlenmedi';

  return (
    <div className={`bg-card rounded-3xl shadow-card overflow-hidden ${ds === 'isaretlenmedi' ? 'ring-2 ring-sun/60' : ''}`}>
      <div className="flex items-center gap-3 p-4">
        <div className={`h-12 w-12 shrink-0 rounded-2xl flex items-center justify-center text-2xl ${TONE[tm.tone].soft}`}>
          {getTherapyIcon(session.therapyType)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-lg font-black text-ink tabular-nums">{session.time}</span>
            <Pill tone={tm.tone}>{tm.label}</Pill>
          </div>
          <p className="text-sm font-semibold text-ink-2 truncate">
            {session.therapyType || 'Özel Eğitim'}
            {session.durationMinutes ? ` · ${session.durationMinutes} dk` : ''}
          </p>
        </div>
        {!open && (
          <button type="button" disabled={!editable} onClick={onOpenStatus} className="shrink-0">
            <Pill tone={st.tone} className="h-8 px-3 text-[13px]">
              <span>{st.emoji}</span>
              {st.short}
            </Pill>
          </button>
        )}
      </div>

      {!compact && session.originalDateStr && (
        <p className="px-4 -mt-1 pb-3 text-xs font-semibold text-lilac">🔄 {formatTurkishDateKey(session.originalDateStr)} dersinin telafisi</p>
      )}
      {!compact && session.note && !session.originalDateStr && <p className="px-4 -mt-1 pb-3 text-xs text-muted line-clamp-2">📝 {session.note}</p>}

      {open && editable && (
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 px-3 pb-3">
          <Button variant="soft" onClick={() => onStatus('katildi')} icon={<Check className="w-5 h-5" />}>
            Geldi
          </Button>
          <Button variant="danger" onClick={() => onStatus('gelmedi')} icon={<X className="w-5 h-5" />}>
            Gelmedi
          </Button>
          <button
            type="button"
            onClick={onOpenStatus}
            aria-label="Diğer durumlar"
            className="h-11 w-11 rounded-2xl bg-card-2 text-ink-2 flex items-center justify-center active:scale-95 transition"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>
      )}
      {open && !editable && ds === 'isaretlenmedi' && <p className="px-4 pb-3 text-xs font-bold text-sun">Katılım henüz işaretlenmedi</p>}
    </div>
  );
};

// ---------------------------------------------------------------- Durum seçici

export const StatusSheet: React.FC<{
  open: boolean;
  current?: AttendanceStatus;
  title?: string;
  onClose: () => void;
  onPick: (s: AttendanceStatus) => void;
}> = ({ open, current, title, onClose, onPick }) => (
  <Sheet open={open} onClose={onClose} title="Ders durumu" subtitle={title}>
    <div className="grid grid-cols-2 gap-2.5">
      {STATUS_CHOICES.map((s) => {
        const m = STATUS_META[s];
        const active = current === s;
        return (
          <button
            key={s}
            type="button"
            onClick={() => {
              onPick(s);
              onClose();
            }}
            className={`h-16 rounded-2xl px-3 flex items-center gap-2.5 text-left font-bold transition active:scale-[0.97] ${
              active ? `${TONE[m.tone].solid}` : `bg-card shadow-card text-ink`
            }`}
          >
            <span className="text-2xl">{m.emoji}</span>
            <span className="text-sm leading-tight">{m.label}</span>
          </button>
        );
      })}
    </div>
    <p className="text-xs text-muted mt-4 px-1">
      Raporlu bir ders gelinmedi, iptal ya da hastalık olarak işaretlenirse <b>Telafi</b> listesine eklenir.
    </p>
  </Sheet>
);

// ---------------------------------------------------------------- Giriş

export const LoginSheet: React.FC<{
  open: boolean;
  reason?: string;
  onClose: () => void;
  onLogin: (u: string, p: string) => Promise<void>;
}> = ({ open, reason, onClose, onLogin }) => {
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await onLogin(u.trim(), p);
      setU('');
      setP('');
      onClose();
    } catch (ex: any) {
      setErr(ex?.message || 'Giriş yapılamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Veli girişi" subtitle={reason || 'Düzenleme ve ödemeler için giriş yapın.'}>
      <form onSubmit={submit} className="space-y-4 pt-1">
        <div className="mx-auto h-16 w-16 rounded-3xl bg-primary-soft text-primary flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <Field label="Kullanıcı adı">
          <input className={inputClass} autoComplete="username" autoCapitalize="none" value={u} onChange={(e) => setU(e.target.value)} required />
        </Field>
        <Field label="Şifre">
          <div className="relative">
            <input
              className={`${inputClass} pr-12`}
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={p}
              onChange={(e) => setP(e.target.value)}
              required
            />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-1 top-1 h-10 w-10 flex items-center justify-center text-muted" aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'}>
              {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </Field>
        {err && <p className="text-sm font-bold text-rose bg-rose-soft rounded-2xl px-4 py-3">{err}</p>}
        <Button type="submit" size="lg" block disabled={busy} icon={busy ? <Loader2 className="w-5 h-5 animate-spin" /> : undefined}>
          Giriş yap
        </Button>
        <p className="text-center text-xs text-muted">Bu cihazda giriş 6 ay hatırlanır.</p>
      </form>
    </Sheet>
  );
};
