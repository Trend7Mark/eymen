import { ProgramConfig, TherapyCategory } from '../types';

export const DEFAULT_PROGRAM_CONFIG: ProgramConfig = {
  childName: 'Eymen',
  sessionFee: 600, // 600 TL
  workingDays: [2, 3, 4, 5, 6], // Salı, Çarşamba, Perşembe, Cuma, Cumartesi
  offDays: [0, 1], // Pazar, Pazartesi
  templates: [
    // Standart Aylık 8 Saat Raporlu Ders Düzeni (Haftada 2 Saat x 4 Hafta = 8 Saat Raporlu)
    // Salı (Day 2)
    { id: 't-sal-1', dayOfWeek: 2, startTime: '09:00', durationMinutes: 40, type: 'raporlu', therapyCategory: 'Dil ve Konuşma Terapisi' },
    { id: 't-sal-2', dayOfWeek: 2, startTime: '14:00', durationMinutes: 40, type: 'ozel', therapyCategory: 'Özel Eğitim' },

    // Çarşamba (Day 3)
    { id: 't-car-1', dayOfWeek: 3, startTime: '14:00', durationMinutes: 40, type: 'ozel', therapyCategory: 'Özel Eğitim' },

    // Perşembe (Day 4)
    { id: 't-per-1', dayOfWeek: 4, startTime: '09:00', durationMinutes: 40, type: 'raporlu', therapyCategory: 'Özel Eğitim' },
    { id: 't-per-2', dayOfWeek: 4, startTime: '14:00', durationMinutes: 40, type: 'ozel', therapyCategory: 'Özel Eğitim' },

    // Cuma (Day 5)
    { id: 't-cum-1', dayOfWeek: 5, startTime: '14:00', durationMinutes: 40, type: 'ozel', therapyCategory: 'Özel Eğitim' },

    // Cumartesi (Day 6)
    { id: 't-cmt-1', dayOfWeek: 6, startTime: '10:00', durationMinutes: 40, type: 'ozel', therapyCategory: 'Özel Eğitim' },
  ],
};

export const DEFAULT_THERAPY_CATEGORIES: TherapyCategory[] = [
  { id: 'ozel-egitim', name: 'Özel Eğitim', color: 'bg-emerald-500', icon: '🧠' },
  { id: 'dil-konusma', name: 'Dil ve Konuşma Terapisi', color: 'bg-amber-500', icon: '🗣️' },
];

export function getTherapyIcon(categoryName?: string): string {
  if (!categoryName) return '🎓';
  const nameLower = categoryName.toLowerCase();
  
  if (nameLower.includes('dil') || nameLower.includes('konuşma') || nameLower.includes('terapist')) {
    return '🗣️';
  }
  if (nameLower.includes('özel') || nameLower.includes('egitim') || nameLower.includes('eğitim')) {
    return '🧠';
  }

  const found = DEFAULT_THERAPY_CATEGORIES.find(
    (c) => c.name.toLowerCase() === nameLower || nameLower.includes(c.name.toLowerCase())
  );
  if (found && found.icon) return found.icon;

  return '🎓';
}

export const DAY_NAMES_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];

export const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];
