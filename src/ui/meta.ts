import { AttendanceStatus, DaySession, SessionType } from '../types';
import { isSessionTimePassed } from '../utils/dateUtils';

/** Seansın ekranda gösterilecek durumu. Saati geçmiş ama işaretlenmemiş ders "işaretlenmedi" sayılır. */
export type DisplayStatus = AttendanceStatus | 'isaretlenmedi';

export function displayStatus(dateStr: string, s: DaySession): DisplayStatus {
  if (s.status === 'bekliyor' && isSessionTimePassed(dateStr, s.time, s.durationMinutes || 40)) return 'isaretlenmedi';
  return s.status;
}

export const STATUS_META: Record<DisplayStatus, { label: string; short: string; emoji: string; tone: Tone }> = {
  bekliyor: { label: 'Bekliyor', short: 'Bekliyor', emoji: '⏳', tone: 'neutral' },
  isaretlenmedi: { label: 'İşaretlenmedi', short: 'İşaretle', emoji: '❔', tone: 'sun' },
  katildi: { label: 'Geldi', short: 'Geldi', emoji: '✅', tone: 'primary' },
  gelmedi: { label: 'Gelmedi', short: 'Gelmedi', emoji: '⚠️', tone: 'rose' },
  iptal: { label: 'İptal edildi', short: 'İptal', emoji: '❌', tone: 'rose' },
  hastalik: { label: 'Hastalık / rapor', short: 'Hasta', emoji: '🤒', tone: 'peach' },
  ogretmen_izin: { label: 'Öğretmen izinli', short: 'Öğr. izinli', emoji: '👩‍🏫', tone: 'peach' },
  veli_izin: { label: 'Veli izni', short: 'Veli izni', emoji: '🚗', tone: 'peach' },
  kar_tatili: { label: 'Kar tatili', short: 'Kar tatili', emoji: '❄️', tone: 'sky' },
  kurum_kapali: { label: 'Kurum kapalı', short: 'Kurum kapalı', emoji: '🚪', tone: 'sky' },
  ertelendi: { label: 'Ertelendi', short: 'Ertelendi', emoji: '➡️', tone: 'lilac' },
  telafi: { label: 'Telafi dersi', short: 'Telafi', emoji: '🔄', tone: 'lilac' },
};

/** Durum seçerken gösterilen sıra (ilk ikisi hızlı düğmelerdir). */
export const STATUS_CHOICES: AttendanceStatus[] = [
  'katildi',
  'gelmedi',
  'hastalik',
  'iptal',
  'ogretmen_izin',
  'veli_izin',
  'kar_tatili',
  'kurum_kapali',
  'ertelendi',
  'bekliyor',
];

export const TYPE_META: Record<SessionType, { label: string; tone: Tone; hint: string }> = {
  raporlu: { label: 'Raporlu', tone: 'primary', hint: 'RAM/MEB raporlu, ücretsiz (aylık 8 saat)' },
  ozel: { label: 'Özel', tone: 'peach', hint: 'Ücretli özel ders' },
  telafi: { label: 'Telafi', tone: 'lilac', hint: 'Kaçan raporlu dersin telafisi' },
};

export type Tone = 'primary' | 'peach' | 'rose' | 'lilac' | 'sky' | 'sun' | 'neutral';

export const TONE: Record<Tone, { soft: string; text: string; solid: string; dot: string }> = {
  primary: { soft: 'bg-primary-soft', text: 'text-primary-strong', solid: 'bg-primary text-primary-ink', dot: 'bg-primary' },
  peach: { soft: 'bg-peach-soft', text: 'text-peach', solid: 'bg-peach text-white', dot: 'bg-peach' },
  rose: { soft: 'bg-rose-soft', text: 'text-rose', solid: 'bg-rose text-white', dot: 'bg-rose' },
  lilac: { soft: 'bg-lilac-soft', text: 'text-lilac', solid: 'bg-lilac text-white', dot: 'bg-lilac' },
  sky: { soft: 'bg-sky-soft', text: 'text-sky', solid: 'bg-sky text-white', dot: 'bg-sky' },
  sun: { soft: 'bg-sun-soft', text: 'text-sun', solid: 'bg-sun text-white', dot: 'bg-sun' },
  neutral: { soft: 'bg-card-2', text: 'text-muted', solid: 'bg-ink text-canvas', dot: 'bg-muted/50' },
};

export function sessionTypeOf(s: DaySession): SessionType {
  if (s.type === 'telafi' || s.isMakeupForSessionId || s.originalDateStr) return s.type === 'ozel' ? 'ozel' : 'telafi';
  return s.type;
}

export function formatMoney(n: number) {
  return `${Math.round(n).toLocaleString('tr-TR')} ₺`;
}

export function formatDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} dk`;
  return m ? `${h} sa ${m} dk` : `${h} saat`;
}

/** Gün kısaltmaları (getDay sırası: 0 = Pazar). Cuma/Cumartesi ve Pazar/Pazartesi karışmasın. */
export const DAY_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
