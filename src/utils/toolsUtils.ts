import { AttendanceStatus, DayOverride, DaySession, ProgramConfig, DateRangeSummary } from '../types';
import {
  formatDateKey,
  parseDateKey,
  getSessionsForDate,
  getSessionFee,
  isCanceledOrRescheduled,
  isSessionTimePassed,
  getStatusReasonLabel,
} from './dateUtils';
import { DAY_NAMES_TR, MONTH_NAMES_TR } from '../data/initialData';

export interface DatedSession {
  dateStr: string;
  session: DaySession;
}

export const isMakeup = (s: DaySession) => s.type === 'telafi' || !!s.isMakeupForSessionId || !!s.originalDateStr;

export function sessionTypeLabel(s: DaySession): string {
  if (isMakeup(s)) return 'Telafi';
  return s.type === 'ozel' ? 'Özel' : 'Raporlu';
}

/** "24 Aralık Perşembe" */
export function longDate(dateStr: string): string {
  const d = parseDateKey(dateStr);
  return `${d.getDate()} ${MONTH_NAMES_TR[d.getMonth()]} ${DAY_NAMES_TR[d.getDay()]}`;
}

export function sessionsInRange(
  start: string,
  end: string,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): DatedSession[] {
  const out: DatedSession[] = [];
  const last = parseDateKey(end);
  for (const d = parseDateKey(start); d <= last; d.setDate(d.getDate() + 1)) {
    const { sessions, isOffDay } = getSessionsForDate(new Date(d), config, overrides);
    if (isOffDay) continue;
    const dateStr = formatDateKey(d);
    sessions.forEach((session) => out.push({ dateStr, session }));
  }
  return out;
}

/**
 * Saati geçtiği hâlde yoklaması girilmemiş dersler (yeniden eskiye).
 * Uygulamada ilk kaydın olduğu günden öncesine ve 120 günden eskisine bakılmaz.
 */
export function getPendingAttendance(config: ProgramConfig, overrides: Record<string, DayOverride>): DatedSession[] {
  const firstRecord = Object.keys(overrides).sort()[0];
  if (!firstRecord) return [];
  const limit = new Date();
  limit.setDate(limit.getDate() - 120);
  const limitStr = formatDateKey(limit);
  const start = firstRecord > limitStr ? firstRecord : limitStr;
  return sessionsInRange(start, formatDateKey(new Date()), config, overrides)
    .filter(({ dateStr, session: s }) => s.status === 'bekliyor' && isSessionTimePassed(dateStr, s.time, s.durationMinutes || 40))
    .reverse();
}

/** Seçilen derslerin durumunu değiştirilmiş gün kayıtlarını üretir (her gün için tek kayıt). */
export function applyStatus(
  items: { dateStr: string; sessionId: string }[],
  status: AttendanceStatus,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): Record<string, DayOverride> {
  const byDate: Record<string, Set<string>> = {};
  items.forEach((i) => (byDate[i.dateStr] ||= new Set()).add(i.sessionId));
  const out: Record<string, DayOverride> = {};
  for (const [dateStr, ids] of Object.entries(byDate)) {
    const existing = overrides[dateStr];
    const sessions = existing?.sessions || getSessionsForDate(parseDateKey(dateStr), config, overrides).sessions;
    out[dateStr] = {
      ...existing,
      dateStr,
      isOffDay: existing?.isOffDay || false,
      sessions: sessions.map((s) => (ids.has(s.id) ? { ...s, status } : s)),
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Telefon takvimi (.ics)

const icsEscape = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Takvim dosyasında satırlar en fazla 75 bayt olmalı; Türkçe harfler bölünmeden katlanır. */
function foldLine(line: string): string {
  const enc = new TextEncoder();
  let out = '';
  let len = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (len + n > 73) {
      out += '\r\n ';
      len = 1;
    }
    out += ch;
    len += n;
  }
  return out;
}

const icsTime = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function buildIcs(items: DatedSession[], config: ProgramConfig, reminderMinutes: number): string {
  const now = new Date();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ReHa Takip//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:ReHa Takip',
  ];
  for (const { dateStr, session: s } of items) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const [h, min] = s.time.split(':').map(Number);
    // Türkiye saati yıl boyunca UTC+3
    const start = new Date(Date.UTC(y, m - 1, d, h - 3, min || 0));
    const dow = parseDateKey(dateStr).getDay();
    const duration =
      s.durationMinutes || config.templates.find((t) => t.dayOfWeek === dow && t.startTime === s.time)?.durationMinutes || 40;
    const title = `${config.childName ? `${config.childName}: ` : ''}${s.therapyType || 'Ders'} (${sessionTypeLabel(s)})`;
    lines.push(
      'BEGIN:VEVENT',
      // Aynı gün ve saat hep aynı kimliği alır: dosya tekrar eklenince ders ikiye katlanmaz
      `UID:${dateStr}-${s.time.replace(':', '')}@reha-takip`,
      `SEQUENCE:${Math.floor(now.getTime() / 60000) - 29000000}`,
      `DTSTAMP:${icsTime(now)}`,
      `DTSTART:${icsTime(start)}`,
      `DTEND:${icsTime(new Date(start.getTime() + duration * 60000))}`,
      `SUMMARY:${icsEscape(title)}`
    );
    if (reminderMinutes > 0) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(title)}`, `TRIGGER:-PT${reminderMinutes}M`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** Bugünden itibaren yapılacak dersler (iptal/ertelenenler ve saati geçenler hariç). */
export function upcomingSessions(days: number, config: ProgramConfig, overrides: Record<string, DayOverride>): DatedSession[] {
  const end = new Date();
  end.setDate(end.getDate() + days);
  return sessionsInRange(formatDateKey(new Date()), formatDateKey(end), config, overrides).filter(
    ({ dateStr, session: s }) => s.status === 'bekliyor' && !isSessionTimePassed(dateStr, s.time, s.durationMinutes || 40)
  );
}

// ---------------------------------------------------------------------------
// WhatsApp özeti

export function buildShareText(
  monthKey: string,
  summary: DateRangeSummary,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>,
  opts: { fee: boolean; list: boolean }
): string {
  const [y, m] = monthKey.split('-').map(Number);
  const tl = (n: number) => `${n.toLocaleString('tr-TR')} TL`;
  const items = sessionsInRange(summary.startDate, summary.endDate, config, overrides);
  const attended = items.filter((i) => i.session.status === 'katildi').length;
  const missed = items.filter((i) => isCanceledOrRescheduled(i.session.status)).length;
  const lines = [
    `*${config.childName ? `${config.childName} - ` : ''}${MONTH_NAMES_TR[m - 1]} ${y} Ders Özeti*`,
    '',
    `Raporlu ders: ${summary.raporluCount}`,
    `Özel ders: ${summary.ozelCount}`,
    `Katıldığı ders: ${attended}`,
  ];
  if (missed) lines.push(`Yapılmayan ders: ${missed}`);
  if (opts.fee) {
    lines.push('', `Aylık ücret: ${tl(summary.totalFee)}`, `Ödenen: ${tl(summary.paidTotalFee)}`, `Kalan: ${tl(summary.pendingTotalFee)}`);
  }
  if (opts.list && items.length) {
    lines.push('', '*Dersler*');
    items.forEach(({ dateStr, session: s }) => {
      const status = s.status === 'bekliyor' ? '' : ` - ${getStatusReasonLabel(s.status).shortLabel}`;
      const fee =
        opts.fee && s.type === 'ozel' && !isMakeup(s) && !isCanceledOrRescheduled(s.status)
          ? ` - ${tl(getSessionFee(dateStr, s, config))}`
          : '';
      lines.push(`${longDate(dateStr)} ${s.time} ${sessionTypeLabel(s)}${fee}${status}`);
    });
  }
  return lines.join('\n');
}
