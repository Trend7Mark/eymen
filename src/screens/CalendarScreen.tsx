import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppState } from '../state/useAppState';
import { formatDateKey, generateMonthGrid, calculateRangeSummary, MAX_RAPORLU_HOURS_PER_MONTH } from '../utils/dateUtils';
import { MONTH_NAMES_TR, DAY_NAMES_TR } from '../data/initialData';
import { Button, Card, IconButton, Pill, SectionTitle } from '../ui/kit';
import { STATUS_META, TONE, displayStatus } from '../ui/meta';

interface Props {
  app: AppState;
  onOpenDay: (dateStr: string) => void;
}

const WEEK = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export const CalendarScreen: React.FC<Props> = ({ app, onOpenDay }) => {
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selected, setSelected] = useState(formatDateKey(today));
  const touch = useRef<number | null>(null);

  const grid = useMemo(() => generateMonthGrid(ym.y, ym.m, app.config, app.overrides), [ym, app.config, app.overrides]);
  const summary = useMemo(
    () => calculateRangeSummary(formatDateKey(new Date(ym.y, ym.m, 1)), formatDateKey(new Date(ym.y, ym.m + 1, 0)), app.config, app.overrides),
    [ym, app.config, app.overrides]
  );
  const sel = grid.find((c) => c.dateStr === selected);

  const shift = (d: number) => setYm(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));
  const goToday = () => {
    setYm({ y: today.getFullYear(), m: today.getMonth() });
    setSelected(formatDateKey(today));
  };

  return (
    <div className="anim-screen">
      <div className="flex items-center gap-2 px-1 pt-2 pb-4">
        <div className="flex-1">
          <p className="text-sm font-bold text-muted">{ym.y}</p>
          <h1 className="text-[28px] leading-tight font-black">{MONTH_NAMES_TR[ym.m]}</h1>
        </div>
        <IconButton label="Önceki ay" onClick={() => shift(-1)} className="bg-card shadow-card">
          <ChevronLeft className="w-5 h-5" />
        </IconButton>
        <IconButton label="Sonraki ay" onClick={() => shift(1)} className="bg-card shadow-card">
          <ChevronRight className="w-5 h-5" />
        </IconButton>
      </div>

      <div className="flex gap-2 mb-3 px-1 overflow-x-auto no-scrollbar">
        <Pill tone="primary">Raporlu {summary.raporluCount}/{MAX_RAPORLU_HOURS_PER_MONTH}</Pill>
        <Pill tone="peach">Özel {summary.ozelCount}</Pill>
        {summary.unresolvedMakeupCount > 0 && <Pill tone="lilac">Telafi bekleyen {summary.unresolvedMakeupCount}</Pill>}
      </div>

      <Card
        pad={false}
        className="p-3 select-none"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 60) shift(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        <div className="grid grid-cols-7 mb-1">
          {WEEK.map((w) => (
            <span key={w} className="text-center text-[11px] font-extrabold text-muted py-1">
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {grid.map((c) => {
            const isSel = c.dateStr === selected;
            const needsMark = !c.isOffDay && c.sessions.some((s) => displayStatus(c.dateStr, s) === 'isaretlenmedi');
            return (
              <button
                key={c.dateStr}
                type="button"
                onClick={() => (isSel ? onOpenDay(c.dateStr) : setSelected(c.dateStr))}
                className={`relative mx-auto h-12 w-full max-w-12 rounded-2xl flex flex-col items-center justify-center gap-1 transition active:scale-90 ${
                  isSel ? 'bg-ink text-canvas' : c.isToday ? 'bg-primary-soft text-primary-strong' : ''
                } ${!c.isCurrentMonth ? 'opacity-30' : ''}`}
              >
                <span className={`text-[15px] font-extrabold leading-none ${c.isOffDay && !isSel ? 'text-muted' : ''}`}>{c.dayNumber}</span>
                <span className="flex gap-0.5 h-1.5">
                  {!c.isOffDay &&
                    c.sessions.slice(0, 3).map((s) => <span key={s.id} className={`h-1.5 w-1.5 rounded-full ${TONE[STATUS_META[displayStatus(c.dateStr, s)].tone].dot}`} />)}
                </span>
                {needsMark && <span className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-sun ring-2 ring-card" />}
              </button>
            );
          })}
        </div>
      </Card>

      <div className="flex flex-wrap gap-x-3 gap-y-1 px-2 mt-3 text-[11px] font-bold text-muted">
        {(['katildi', 'gelmedi', 'hastalik', 'ertelendi', 'bekliyor', 'isaretlenmedi'] as const).map((k) => (
          <span key={k} className="flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${TONE[STATUS_META[k].tone].dot}`} />
            {STATUS_META[k].label}
          </span>
        ))}
      </div>

      {sel && (
        <>
          <SectionTitle
            action={
              <button type="button" onClick={goToday} className="text-sm font-extrabold text-primary">
                Bugün
              </button>
            }
          >
            {sel.dayNumber} {MONTH_NAMES_TR[sel.date.getMonth()]} {DAY_NAMES_TR[sel.date.getDay()]}
          </SectionTitle>
          <Card pad={false} className="divide-y divide-line">
            {sel.isOffDay ? (
              <p className="p-4 text-sm font-bold text-muted">🌙 {sel.isCustomOffReason || 'Kapalı gün'}</p>
            ) : sel.sessions.length === 0 ? (
              <p className="p-4 text-sm font-bold text-muted">Ders yok</p>
            ) : (
              sel.sessions.map((s) => {
                const m = STATUS_META[displayStatus(sel.dateStr, s)];
                return (
                  <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="font-black tabular-nums w-12">{s.time}</span>
                    <span className="flex-1 min-w-0 truncate font-semibold text-ink-2">{s.therapyType || 'Özel Eğitim'}</span>
                    <Pill tone={m.tone}>
                      {m.emoji} {m.short}
                    </Pill>
                  </div>
                );
              })
            )}
          </Card>
          <Button variant="soft" block className="mt-3" onClick={() => onOpenDay(sel.dateStr)}>
            Günü aç
          </Button>
        </>
      )}
    </div>
  );
};
