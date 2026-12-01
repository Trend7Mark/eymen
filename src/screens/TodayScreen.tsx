import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { AppState } from '../state/useAppState';
import { formatDateKey, generateWeekGrid, getSessionsForDate, calculateRangeSummary, getMakeupPoolSessions, MAX_RAPORLU_HOURS_PER_MONTH, timeToMinutes } from '../utils/dateUtils';
import { MONTH_NAMES_TR, DAY_NAMES_TR } from '../data/initialData';
import { Card, Empty, SectionTitle } from '../ui/kit';
import { SessionCard, StatusSheet } from '../ui/session';
import { STATUS_META, TONE, displayStatus, formatMoney, DAY_SHORT } from '../ui/meta';

interface Props {
  app: AppState;
  onOpenDay: (dateStr: string) => void;
  onGoMakeup: () => void;
  onGoPayments: () => void;
}

function greeting(h: number) {
  if (h < 6) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export const TodayScreen: React.FC<Props> = ({ app, onOpenDay, onGoMakeup, onGoPayments }) => {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);
  const [statusFor, setStatusFor] = useState<string | null>(null);

  const todayStr = formatDateKey(now);
  const today = useMemo(() => getSessionsForDate(now, app.config, app.overrides), [todayStr, app.config, app.overrides]);
  const week = useMemo(() => generateWeekGrid(now, app.config, app.overrides), [todayStr, app.config, app.overrides]);
  const monthStart = formatDateKey(new Date(now.getFullYear(), now.getMonth(), 1));
  const monthEnd = formatDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const summary = useMemo(
    () => calculateRangeSummary(monthStart, monthEnd, app.config, app.overrides, app.payments),
    [monthStart, monthEnd, app.config, app.overrides, app.payments]
  );
  const makeupCount = useMemo(() => getMakeupPoolSessions(app.config, app.overrides).length, [app.config, app.overrides]);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const next = today.isOffDay ? undefined : today.sessions.find((s) => s.status === 'bekliyor' && timeToMinutes(s.time) + (s.durationMinutes || 40) > nowMin);
  const nextIn = next ? timeToMinutes(next.time) - nowMin : 0;

  const name = app.config.childName?.split(' ')[0] || 'Eymen';

  return (
    <div className="anim-screen">
      {/* Karşılama */}
      <div className="px-1 pt-2 pb-4">
        <p className="text-sm font-bold text-muted">
          {now.getDate()} {MONTH_NAMES_TR[now.getMonth()]} {DAY_NAMES_TR[now.getDay()]}
        </p>
        <h1 className="text-[28px] leading-tight font-black text-ink">
          {greeting(now.getHours())},<br />
          <span className="text-primary">{name}</span> için bugün
        </h1>
      </div>

      {/* Sıradaki ders */}
      {next && (
        <div className="rounded-3xl p-5 mb-4 bg-primary text-primary-ink shadow-card relative overflow-hidden">
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
          <div className="absolute right-6 -bottom-10 h-24 w-24 rounded-full bg-white/10" />
          <p className="text-xs font-extrabold uppercase tracking-wider opacity-80">Sıradaki ders</p>
          <p className="text-3xl font-black mt-1 tabular-nums">{next.time}</p>
          <p className="font-bold opacity-90">{next.therapyType || 'Özel Eğitim'}</p>
          <p className="mt-3 inline-flex items-center h-8 px-3 rounded-full bg-white/20 text-sm font-extrabold">
            {nextIn > 0 ? (nextIn >= 60 ? `${Math.floor(nextIn / 60)} sa ${nextIn % 60} dk sonra` : `${nextIn} dk sonra`) : 'Şu an derste'}
          </p>
        </div>
      )}

      {/* Bugünün dersleri */}
      <SectionTitle>Bugünün dersleri</SectionTitle>
      {today.isOffDay ? (
        <Card>
          <Empty emoji="🌙" title={today.isCustomOffReason || 'Bugün ders yok'} text="Dinlenme günü. İyi vakit geçirin!" />
        </Card>
      ) : today.sessions.length === 0 ? (
        <Card>
          <Empty emoji="☀️" title="Bugün ders yok" />
        </Card>
      ) : (
        <div className="space-y-3">
          {today.sessions.map((s) => (
            <SessionCard
              key={s.id}
              dateStr={todayStr}
              session={s}
              editable={app.authenticated}
              onStatus={(st) => app.setStatus(todayStr, s.id, st)}
              onOpenStatus={() => setStatusFor(s.id)}
            />
          ))}
          {!app.authenticated && <p className="text-xs text-muted text-center pt-1">Katılımı işaretlemek için Ayarlar’dan giriş yapın.</p>}
        </div>
      )}

      {/* Hafta şeridi */}
      <SectionTitle>Bu hafta</SectionTitle>
      <div className="grid grid-cols-7 gap-1.5">
        {week.map((d) => {
          const isToday = d.dateStr === todayStr;
          return (
            <button
              key={d.dateStr}
              type="button"
              onClick={() => onOpenDay(d.dateStr)}
              className={`rounded-2xl py-2.5 flex flex-col items-center gap-1 transition active:scale-95 ${
                isToday ? 'bg-ink text-canvas' : 'bg-card shadow-card text-ink'
              }`}
            >
              <span className={`text-[11px] font-extrabold ${isToday ? 'opacity-70' : 'text-muted'}`}>{DAY_SHORT[d.date.getDay()]}</span>
              <span className="text-lg font-black leading-none">{d.dayNumber}</span>
              <span className="flex gap-0.5 h-1.5">
                {d.isOffDay ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-muted/40" />
                ) : (
                  d.sessions.slice(0, 3).map((s) => <span key={s.id} className={`h-1.5 w-1.5 rounded-full ${TONE[STATUS_META[displayStatus(d.dateStr, s)].tone].dot}`} />)
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Ay özeti */}
      <SectionTitle>{MONTH_NAMES_TR[now.getMonth()]} özeti</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs font-extrabold text-muted uppercase tracking-wide">Raporlu</p>
          <p className="text-2xl font-black mt-1">
            {summary.raporluCount}
            <span className="text-base text-muted font-bold"> / {MAX_RAPORLU_HOURS_PER_MONTH}</span>
          </p>
          <div className="h-2 rounded-full bg-card-2 mt-2 overflow-hidden">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (summary.raporluCount / MAX_RAPORLU_HOURS_PER_MONTH) * 100)}%` }} />
          </div>
        </Card>
        <Card>
          <p className="text-xs font-extrabold text-muted uppercase tracking-wide">Özel ders</p>
          <p className="text-2xl font-black mt-1">{summary.ozelCount}</p>
          <p className="text-xs font-bold text-muted mt-1">{summary.canceledOzelCount > 0 ? `${summary.canceledOzelCount} iptal` : 'seans'}</p>
        </Card>
        <button type="button" onClick={onGoMakeup} className="text-left">
          <Card className="h-full">
            <p className="text-xs font-extrabold text-muted uppercase tracking-wide">Telafi bekleyen</p>
            <p className={`text-2xl font-black mt-1 ${makeupCount ? 'text-lilac' : ''}`}>{makeupCount}</p>
            <p className="text-xs font-bold text-muted mt-1 flex items-center">
              Listeye git <ChevronRight className="w-3.5 h-3.5" />
            </p>
          </Card>
        </button>
        <button type="button" onClick={onGoPayments} className="text-left">
          <Card className="h-full">
            <p className="text-xs font-extrabold text-muted uppercase tracking-wide">Bu ay ücret</p>
            {app.authenticated ? (
              <>
                <p className="text-2xl font-black mt-1">{formatMoney(summary.totalFee)}</p>
                <p className={`text-xs font-bold mt-1 ${summary.pendingTotalFee > 0 ? 'text-peach' : 'text-primary'}`}>
                  {summary.pendingTotalFee > 0 ? `${formatMoney(summary.pendingTotalFee)} kalan` : 'Ödendi'}
                </p>
              </>
            ) : (
              <p className="text-sm font-bold text-muted mt-2">🔒 Giriş gerekli</p>
            )}
          </Card>
        </button>
      </div>

      <StatusSheet
        open={!!statusFor}
        current={today.sessions.find((s) => s.id === statusFor)?.status}
        onClose={() => setStatusFor(null)}
        onPick={(st) => statusFor && app.setStatus(todayStr, statusFor, st)}
      />
    </div>
  );
};
