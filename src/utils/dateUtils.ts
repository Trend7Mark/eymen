import { ProgramConfig, DayOverride, DaySession, DateRangeSummary, MonthlyPaymentRecord, CrossMonthMakeupNote, AttendanceStatus, SessionTemplate } from '../types';
import { MONTH_NAMES_TR, DAY_NAMES_TR } from '../data/initialData';

/**
 * Checks if a status represents cancellation, absence, illness, holiday, or rescheduling
 */
export function isCanceledOrRescheduled(status: AttendanceStatus): boolean {
  return (
    status === 'iptal' ||
    status === 'hastalik' ||
    status === 'ogretmen_izin' ||
    status === 'kar_tatili' ||
    status === 'veli_izin' ||
    status === 'kurum_kapali' ||
    status === 'ertelendi' ||
    status === 'gelmedi'
  );
}

export function getStatusReasonLabel(status: AttendanceStatus): { label: string; icon: string; shortLabel: string } {
  switch (status) {
    case 'hastalik':
      return { label: 'Öğrenci Hastalığı / Rapor', icon: '🤒', shortLabel: 'Öğrenci Hasta' };
    case 'ogretmen_izin':
      return { label: 'Öğretmen Hasta / İzinli', icon: '👨‍🏫', shortLabel: 'Öğretmen İzinli' };
    case 'kar_tatili':
      return { label: 'Kar Tatili / Hava Muhalefeti', icon: '❄️', shortLabel: 'Kar Tatili' };
    case 'veli_izin':
      return { label: 'Aile / Veli İzni', icon: '🚗', shortLabel: 'Veli İzni' };
    case 'kurum_kapali':
      return { label: 'Merkez / Kurum Kapalı', icon: '🚪', shortLabel: 'Kurum Kapalı' };
    case 'ertelendi':
      return { label: 'Ertelendi / Başka Güne Alındı', icon: '➡️', shortLabel: 'Ertelendi' };
    case 'iptal':
      return { label: 'İptal Edildi', icon: '❌', shortLabel: 'İptal' };
    case 'gelmedi':
      return { label: 'Gelmedi (Ders Saati Geçti)', icon: '⚠️', shortLabel: 'Gelmedi' };
    case 'katildi':
      return { label: 'Katıldı', icon: '✅', shortLabel: 'Katıldı' };
    case 'telafi':
      return { label: 'Telafi Dersi', icon: '🔄', shortLabel: 'Telafi' };
    default:
      return { label: 'Bekliyor', icon: '⏳', shortLabel: 'Bekliyor' };
  }
}

export function formatTurkishDateKey(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return dateStr;
  return `${d} ${MONTH_NAMES_TR[m - 1]} ${y}`;
}

export function getMonthNameFromDateKey(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';
  const m = parseInt(parts[1], 10);
  if (isNaN(m) || m < 1 || m > 12) return '';
  return MONTH_NAMES_TR[m - 1];
}

/**
 * Format a Date object to YYYY-MM-DD string
 */
export function formatDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse YYYY-MM-DD string to Date
 */
export function parseDateKey(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Check if a date is a Turkish official public holiday
 */
export function getTurkishPublicHoliday(date: Date): string | null {
  const month = date.getMonth() + 1; // 1-12
  const day = date.getDate(); // 1-31
  const year = date.getFullYear();

  // Sabit Resmi Tatiller
  if (month === 1 && day === 1) return 'Resmi Tatil (Yılbaşı)';
  if (month === 4 && day === 23) return 'Resmi Tatil (23 Nisan Ulusal Egemenlik ve Çocuk Bayramı)';
  if (month === 5 && day === 1) return 'Resmi Tatil (1 Mayıs Emek ve Dayanışma Günü)';
  if (month === 5 && day === 19) return 'Resmi Tatil (19 Mayıs Atatürk\'ü Anma, Gençlik ve Spor Bayramı)';
  if (month === 7 && day === 15) return 'Resmi Tatil (15 Temmuz Demokrasi ve Milli Birlik Günü)';
  if (month === 8 && day === 30) return 'Resmi Tatil (30 Ağustos Zafer Bayramı)';
  if (month === 10 && day === 29) return 'Resmi Tatil (29 Ekim Cumhuriyet Bayramı)';

  // Dini Bayramlar (Ramazan ve Kurban Bayramları)
  const mmdd = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  if (year === 2025) {
    if (['03-29', '03-30', '03-31', '04-01'].includes(mmdd)) return 'Resmi Tatil (Ramazan Bayramı)';
    if (['06-05', '06-06', '06-07', '06-08', '06-09'].includes(mmdd)) return 'Resmi Tatil (Kurban Bayramı)';
  } else if (year === 2026) {
    if (['03-19', '03-20', '03-21', '03-22'].includes(mmdd)) return 'Resmi Tatil (Ramazan Bayramı)';
    if (['05-26', '05-27', '05-28', '05-29', '05-30'].includes(mmdd)) return 'Resmi Tatil (Kurban Bayramı)';
  } else if (year === 2027) {
    if (['03-08', '03-09', '03-10', '03-11'].includes(mmdd)) return 'Resmi Tatil (Ramazan Bayramı)';
    if (['05-16', '05-17', '05-18', '05-19', '05-20'].includes(mmdd)) return 'Resmi Tatil (Kurban Bayramı)';
  } else if (year === 2028) {
    if (['02-25', '02-26', '02-27', '02-28'].includes(mmdd)) return 'Resmi Tatil (Ramazan Bayramı)';
    if (['05-04', '05-05', '05-06', '05-07', '05-08'].includes(mmdd)) return 'Resmi Tatil (Kurban Bayramı)';
  } else if (year === 2029) {
    if (['02-13', '02-14', '02-15', '02-16'].includes(mmdd)) return 'Resmi Tatil (Ramazan Bayramı)';
    if (['04-23', '04-24', '04-25', '04-26', '04-27'].includes(mmdd)) return 'Resmi Tatil (Kurban Bayramı)';
  } else if (year === 2030) {
    if (['02-03', '02-04', '02-05', '02-06'].includes(mmdd)) return 'Resmi Tatil (Ramazan Bayramı)';
    if (['04-12', '04-13', '04-14', '04-15', '04-16'].includes(mmdd)) return 'Resmi Tatil (Kurban Bayramı)';
  }

  return null;
}

/**
 * Helper to check if a session's scheduled time has passed
 */
export function isSessionTimePassed(dateStr: string, sessionTime: string, durationMinutes = 40): boolean {
  if (!dateStr || !sessionTime) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, min] = sessionTime.split(':').map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d) || isNaN(h)) return false;

  const sessionEnd = new Date(y, m - 1, d, h, (min || 0) + durationMinutes, 0);
  return Date.now() > sessionEnd.getTime();
}

export const MAX_RAPORLU_HOURS_PER_MONTH = 8;

export interface MissedHolidayRaporlu {
  originalDateKey: string;
  holidayName: string;
  therapyCategory: string;
  templateId: string;
}

/**
 * Builds the pending queue of missed holiday 'raporlu' sessions prior to a given target date.
 * Also simulates previous working days' 'ozel' slot replacements so only truly un-replaced
 * makeups remain in the queue when reaching targetDate.
 */
export function getPendingHolidayMakeupsQueue(
  targetDate: Date,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): MissedHolidayRaporlu[] {
  const queue: MissedHolidayRaporlu[] = [];
  // MEB ve RAM mevzuatına göre resmi tatil telafileri YALNIZCA AYNI TAKVİM AYI İÇERİSİNDE yapılabilir.
  // Bir ayın tatili veya eksik dersi asla bir sonraki aya devredilemez / yansıtılamaz.
  // Bu nedenle arama hedef günün bulunduğu ayın 1. gününden başlar.
  const startLookback = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);

  let monthlyRaporluCount = 0;
  const cur = new Date(startLookback);
  while (cur < targetDate) {
    const curKey = formatDateKey(cur);
    const dayOfWeek = cur.getDay();
    const dayOverride = overrides[curKey];
    const holiday = getTurkishPublicHoliday(cur);
    const isConfiguredOff = config.offDays.includes(dayOfWeek);

    let isOff = false;
    if (dayOverride?.isOffDay !== undefined) {
      isOff = dayOverride.isOffDay;
    } else if (holiday || isConfiguredOff) {
      isOff = true;
    }

    if (isOff) {
      // If this was a holiday or configured off, check if there were scheduled 'raporlu' templates
      if (holiday || dayOverride?.isOffDay) {
        const raporluTemplates = config.templates.filter(
          (t) => t.dayOfWeek === dayOfWeek && t.type === 'raporlu'
        );
        for (const t of raporluTemplates) {
          // Eğer o aydaki 8 saatlik raporlu kotası bu tatilden önce zaten dolmuşsa (örneğin 5. hafta tatili),
          // bu ders zaten fazla/kotayı aşan ders olacağı için telafi doğmaz!
          if (monthlyRaporluCount < MAX_RAPORLU_HOURS_PER_MONTH) {
            monthlyRaporluCount++;
            queue.push({
              originalDateKey: curKey,
              holidayName: holiday || 'Resmi Tatil',
              therapyCategory: t.therapyCategory,
              templateId: t.id,
            });
          }
        }
      }
    } else {
      // Working day
      if (dayOverride?.sessions) {
        // If parent has explicit sessions, see if any telafi consumed a holiday
        for (const s of dayOverride.sessions) {
          if (s.type === 'telafi' && queue.length > 0) {
            queue.shift();
          } else if (s.type === 'raporlu' && !isCanceledOrRescheduled(s.status)) {
            if (monthlyRaporluCount < MAX_RAPORLU_HOURS_PER_MONTH) {
              monthlyRaporluCount++;
            }
          }
        }
      } else {
        // Regular templates: each 'ozel' template on this working day consumed one missed holiday makeup
        const templates = config.templates
          .filter((t) => t.dayOfWeek === dayOfWeek)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));

        for (const t of templates) {
          if (t.type === 'raporlu') {
            if (monthlyRaporluCount < MAX_RAPORLU_HOURS_PER_MONTH) {
              monthlyRaporluCount++;
            }
          } else if (t.type === 'ozel') {
            if (queue.length > 0) {
              queue.shift(); // Converted this ozel slot to telafi
            }
          }
        }
      }
    }

    cur.setDate(cur.getDate() + 1);
  }

  return queue;
}

/**
 * Count how many 'raporlu' / 'telafi' sessions are already used in the same calendar month before `date`.
 */
export function countRaporluSessionsInMonthBeforeDate(
  date: Date,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): number {
  let count = 0;
  const year = date.getFullYear();
  const month = date.getMonth();
  const currentDay = date.getDate();

  for (let day = 1; day < currentDay; day++) {
    const d = new Date(year, month, day);
    const dateKey = formatDateKey(d);
    const dayOverride = overrides[dateKey];

    if (dayOverride?.sessions) {
      for (const s of dayOverride.sessions) {
        if (
          (s.type === 'raporlu' || s.type === 'telafi') &&
          // Yapılmayan dersler (kar tatili, izin, iptal, hastalık, gelmedi...) kotadan düşmez;
          // aylık özetle (calculateRangeSummary) aynı kural. Aksi halde telafisi yapılan ders iki kez sayılır.
          !isCanceledOrRescheduled(s.status)
        ) {
          count++;
        }
      }
      continue;
    }

    const publicHoliday = getTurkishPublicHoliday(d);
    const dayOfWeek = d.getDay();
    const isConfiguredOff = config.offDays.includes(dayOfWeek);

    let isOff = false;
    if (dayOverride?.isOffDay !== undefined) {
      isOff = dayOverride.isOffDay;
    } else if (publicHoliday || isConfiguredOff) {
      isOff = true;
    }

    if (isOff) continue;

    const pendingHolidayMakeups = getPendingHolidayMakeupsQueue(d, config, overrides);
    const templates = config.templates
      .filter((t) => t.dayOfWeek === dayOfWeek)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    for (const t of templates) {
      if (t.type === 'raporlu') {
        if (count < MAX_RAPORLU_HOURS_PER_MONTH) {
          count++;
        }
      } else if (t.type === 'ozel') {
        if (pendingHolidayMakeups.length > 0 && count < MAX_RAPORLU_HOURS_PER_MONTH) {
          pendingHolidayMakeups.shift();
          count++;
        }
      }
    }
  }

  return count;
}

/**
 * Get sessions for a specific date given config and overrides.
 * If there are missed 'raporlu' sessions from official holidays,
 * the NEXT scheduled 'ozel' (paid) session is automatically converted to 'telafi' (0 TL).
 */
export function getSessionsForDate(
  date: Date,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): { sessions: DaySession[]; isOffDay: boolean; isCustomOffReason?: string } {
  const dateKey = formatDateKey(date);
  const dayOfWeek = date.getDay(); // 0 = Sunday, 1 = Monday, ...
  const dayOverride = overrides[dateKey];

  const publicHoliday = getTurkishPublicHoliday(date);
  const isConfiguredOff = config.offDays.includes(dayOfWeek);

  let isOffDay = false;
  let defaultReason = 'Kapalı';

  if (dayOverride?.isOffDay !== undefined) {
    isOffDay = dayOverride.isOffDay;
    defaultReason = dayOverride.isCustomOffReason || 'Kapalı';
  } else if (publicHoliday) {
    isOffDay = true;
    defaultReason = publicHoliday;
  } else if (isConfiguredOff) {
    isOffDay = true;
    defaultReason = 'Kapalı';
  }

  if (isOffDay) {
    return {
      sessions: dayOverride?.sessions || [],
      isOffDay: true,
      isCustomOffReason: dayOverride?.isCustomOffReason || defaultReason,
    };
  }

  // If parent explicitly set sessions for this day, respect manual parent input completely
  if (dayOverride?.sessions) {
    return {
      sessions: dayOverride.sessions,
      isOffDay: false,
    };
  }

  // Auto-generate sessions from templates for this day of week
  const templatesForDay = config.templates
    .filter((t) => t.dayOfWeek === dayOfWeek)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Get pending holiday makeups from prior holidays that haven't yet been applied
  const pendingHolidayMakeups = getPendingHolidayMakeupsQueue(date, config, overrides);
  let currentMonthRaporluUsed = countRaporluSessionsInMonthBeforeDate(date, config, overrides);

  const sessions: DaySession[] = [];

  for (const t of templatesForDay) {
    let sessionType = t.type;
    let therapyCategory = t.therapyCategory;
    let note: string | undefined = undefined;
    let isMakeupForSessionId: string | undefined = undefined;
    let originalDateStr: string | undefined = undefined;
    let isMakeupResolved: boolean | undefined = undefined;

    if (sessionType === 'raporlu') {
      if (currentMonthRaporluUsed < MAX_RAPORLU_HOURS_PER_MONTH) {
        currentMonthRaporluUsed++;
        sessions.push({
          id: `${dateKey}-${t.id}`,
          time: t.startTime,
          type: sessionType,
          therapyType: therapyCategory,
          status: 'bekliyor',
          note,
          isMakeupForSessionId,
          originalDateStr,
          isMakeupResolved,
        });
      } else {
        // Quota of 8 hours reached for this month!
        // Do NOT create an extra session for this surplus template;
        // continue with single regular 'ozel' session for this day.
      }
    } else if (sessionType === 'ozel') {
      // Check if there is a pending missed holiday raporlu session to replace this paid session!
      if (pendingHolidayMakeups.length > 0 && currentMonthRaporluUsed < MAX_RAPORLU_HOURS_PER_MONTH) {
        const missedHoliday = pendingHolidayMakeups.shift()!;
        sessionType = 'telafi';
        therapyCategory = missedHoliday.therapyCategory || t.therapyCategory;
        isMakeupForSessionId = `${missedHoliday.originalDateKey}-${missedHoliday.templateId}`;
        originalDateStr = missedHoliday.originalDateKey;
        isMakeupResolved = true;
        note = `🔄 ${formatTurkishDateKey(missedHoliday.originalDateKey)} (${missedHoliday.holidayName}) tatil telafi seansı (Ücretli ders yerine)`;
        currentMonthRaporluUsed++;
      }

      sessions.push({
        id: `${dateKey}-${t.id}`,
        time: t.startTime,
        type: sessionType,
        therapyType: therapyCategory,
        status: 'bekliyor',
        note,
        isMakeupForSessionId,
        originalDateStr,
        isMakeupResolved,
      });
    }
  }

  return {
    sessions,
    isOffDay: false,
  };
}

/**
 * Calculate Date Range Summary between startDate and endDate
 */
export function calculateRangeSummary(
  startDateStr: string,
  endDateStr: string,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>,
  monthlyPayments?: Record<string, MonthlyPaymentRecord>
): DateRangeSummary {
  const start = parseDateKey(startDateStr);
  const end = parseDateKey(endDateStr);

  let raporluCount = 0;
  let raporluHours = 0;
  let ozelCount = 0;
  let ozelHours = 0;
  let totalFee = 0;
  let attendedOzelCount = 0;
  let canceledOzelCount = 0;
  let unresolvedMakeupCount = 0;
  const crossMonthMakeups: CrossMonthMakeupNote[] = [];

  const current = new Date(start);
  while (current <= end) {
    const dateKey = formatDateKey(current);
    const { sessions, isOffDay } = getSessionsForDate(current, config, overrides);

    if (!isOffDay) {
      sessions.forEach((s) => {
        const isNotAttended = isCanceledOrRescheduled(s.status);

        // Track unresolved makeups
        if (isNotAttended && s.type === 'raporlu' && s.needsMakeup !== false && !s.isMakeupResolved) {
          unresolvedMakeupCount++;
        }

        // Track cross-month or makeup sessions conducted in this range
        const isMakeupSession =
          s.type === 'telafi' ||
          !!s.originalDateStr ||
          !!s.isMakeupForSessionId ||
          (!!s.note && s.note.toLowerCase().includes('telafi'));

        if (isMakeupSession) {
          let origDate = s.originalDateStr || '';
          if (!origDate && s.isMakeupForSessionId) {
            const dateMatch = s.isMakeupForSessionId.match(/(\d{4}-\d{2}-\d{2})/);
            if (dateMatch) origDate = dateMatch[1];
          }
          if (!origDate && s.note) {
            const dateMatch = s.note.match(/(\d{4}-\d{2}-\d{2})/);
            if (dateMatch) origDate = dateMatch[1];
          }

          crossMonthMakeups.push({
            makeupDateStr: dateKey,
            originalDateStr: origDate || '',
            therapyType: s.therapyType,
            time: s.time,
            note: s.note,
          });
        }

        if (isNotAttended) {
          if (s.type === 'ozel') canceledOzelCount++;
          return;
        }

        if (s.type === 'raporlu' || s.type === 'telafi' || s.isMakeupForSessionId || s.originalDateStr) {
          raporluCount++;
          raporluHours += 1; // 1 hour session default
        } else if (s.type === 'ozel') {
          ozelCount++;
          ozelHours += 1;
          const sessionPrice = getSessionFee(dateKey, s, config);
          totalFee += sessionPrice;

          if (s.status === 'katildi') {
            attendedOzelCount++;
          }
        }
      });
    }

    current.setDate(current.getDate() + 1);
  }

  // Monthly payment breakdown
  const monthKey = startDateStr.slice(0, 7); // e.g. "2026-08"
  const paymentRecord = monthlyPayments ? monthlyPayments[monthKey] : undefined;

  let paidTotalFee = 0;
  let pendingTotalFee = totalFee;

  if (paymentRecord) {
    if (paymentRecord.status === 'odendi') {
      paidTotalFee = paymentRecord.paidAmount !== undefined ? paymentRecord.paidAmount : totalFee;
      pendingTotalFee = Math.max(0, totalFee - paidTotalFee);
    } else if (paymentRecord.status === 'kismi') {
      paidTotalFee = paymentRecord.paidAmount || 0;
      pendingTotalFee = Math.max(0, totalFee - paidTotalFee);
    } else {
      paidTotalFee = paymentRecord.paidAmount || 0;
      pendingTotalFee = Math.max(0, totalFee - paidTotalFee);
    }
  }

  return {
    startDate: startDateStr,
    endDate: endDateStr,
    raporluCount,
    raporluHours,
    ozelCount,
    ozelHours,
    totalFee,
    paidTotalFee,
    pendingTotalFee,
    attendedOzelCount,
    canceledOzelCount,
    unresolvedMakeupCount,
    monthlyPaymentRecord: paymentRecord,
    crossMonthMakeups,
  };
}

/**
 * Bir özel dersin ücreti:
 *  1) Derse tek tek yazılmış ücret (feeOverride),
 *  2) yoksa haftalık programda aynı gün, saat ve terapi alanındaki özel dersin ücreti,
 *  3) yoksa (ders o gün için değişmişse) programda aynı terapi alanındaki başka bir özel dersin ücreti,
 *  4) yoksa genel seans ücreti (config.sessionFee).
 * Programdaki ücretler feeFrom tarihinden itibaren geçerlidir.
 */
export function getSessionFee(dateStr: string, s: DaySession, config: ProgramConfig): number {
  if (s.feeOverride !== undefined && s.feeOverride !== null) return s.feeOverride;
  const dow = parseDateKey(dateStr).getDay();
  const priced = config.templates.filter(
    (x) =>
      x.type === 'ozel' &&
      typeof x.fee === 'number' &&
      (!x.feeFrom || dateStr >= x.feeFrom) &&
      (!s.therapyType || !x.therapyCategory || x.therapyCategory === s.therapyType)
  );
  const slot = priced.find((x) => x.dayOfWeek === dow && x.startTime === s.time);
  const t = slot || (s.therapyType ? priced.find((x) => x.therapyCategory === s.therapyType) : undefined);
  return t ? (t.fee as number) : config.sessionFee;
}

export interface MakeupPoolItem {
  dateStr: string;
  session: DaySession;
}

/**
 * Get all unresolved canceled, sick, or postponed sessions needing a makeup
 */
export function getMakeupPoolSessions(
  config: ProgramConfig,
  overrides: Record<string, DayOverride>,
  lookbackDays = 90
): MakeupPoolItem[] {
  const pool: MakeupPoolItem[] = [];

  // Direct fast lookup from overrides
  Object.entries(overrides).forEach(([dateStr, dayOverride]) => {
    if (dayOverride && Array.isArray(dayOverride.sessions)) {
      dayOverride.sessions.forEach((s) => {
        if (
          s.type === 'raporlu' &&
          (isCanceledOrRescheduled(s.status) || s.status === 'telafi') &&
          s.needsMakeup !== false &&
          !s.isMakeupResolved
        ) {
          pool.push({
            dateStr,
            session: s,
          });
        }
      });
    }
  });

  pool.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  return pool;
}


export interface CalendarGridDay {
  date: Date;
  dateStr: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isOffDay: boolean;
  sessions: DaySession[];
  isCustomOffReason?: string;
}

/**
 * Generate 35 or 42 grid cells for the calendar month starting Monday
 */
export function generateMonthGrid(
  year: number,
  monthIndex: number, // 0-11
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): CalendarGridDay[] {
  const todayStr = formatDateKey(new Date());
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const lastDayOfMonth = new Date(year, monthIndex + 1, 0);

  // Day of week for 1st of month: 0 is Sun, 1 is Mon...
  let startDayOfWeek = firstDayOfMonth.getDay();
  // We want Monday = 0, Tuesday = 1, ..., Sunday = 6
  let leadingDaysCount = (startDayOfWeek + 6) % 7;

  const cells: CalendarGridDay[] = [];

  // Previous month filler days
  for (let i = leadingDaysCount; i > 0; i--) {
    const d = new Date(year, monthIndex, 1 - i);
    const dateStr = formatDateKey(d);
    const { sessions, isOffDay, isCustomOffReason } = getSessionsForDate(d, config, overrides);
    cells.push({
      date: d,
      dateStr,
      dayNumber: d.getDate(),
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isOffDay,
      sessions,
      isCustomOffReason,
    });
  }

  // Current month days
  const totalDays = lastDayOfMonth.getDate();
  for (let day = 1; day <= totalDays; day++) {
    const d = new Date(year, monthIndex, day);
    const dateStr = formatDateKey(d);
    const { sessions, isOffDay, isCustomOffReason } = getSessionsForDate(d, config, overrides);
    cells.push({
      date: d,
      dateStr,
      dayNumber: day,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isOffDay,
      sessions,
      isCustomOffReason,
    });
  }

  // Next month filler days to complete rows (up to 35 or 42 total)
  const remainingDays = (7 - (cells.length % 7)) % 7;
  for (let i = 1; i <= remainingDays; i++) {
    const d = new Date(year, monthIndex + 1, i);
    const dateStr = formatDateKey(d);
    const { sessions, isOffDay, isCustomOffReason } = getSessionsForDate(d, config, overrides);
    cells.push({
      date: d,
      dateStr,
      dayNumber: d.getDate(),
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isOffDay,
      sessions,
      isCustomOffReason,
    });
  }

  return cells;
}

/**
 * Generate 7 days for a given week starting Monday
 */
export function generateWeekGrid(
  referenceDate: Date,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): CalendarGridDay[] {
  const todayStr = formatDateKey(new Date());

  // Find Monday of the current week
  const d = new Date(referenceDate);
  const dayOfWeek = d.getDay(); // 0 is Sun, 1 is Mon...
  const distanceToMonday = (dayOfWeek + 6) % 7;

  const monday = new Date(d);
  monday.setDate(d.getDate() - distanceToMonday);

  const days: CalendarGridDay[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    const dateStr = formatDateKey(cur);
    const { sessions, isOffDay, isCustomOffReason } = getSessionsForDate(cur, config, overrides);

    days.push({
      date: cur,
      dateStr,
      dayNumber: cur.getDate(),
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isOffDay,
      sessions,
      isCustomOffReason,
    });
  }

  return days;
}

/**
 * Convert "HH:MM" string to minutes from midnight
 */
export function timeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
}

/**
 * Convert minutes from midnight to "HH:MM" format
 */
export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface SessionConflictDetail {
  conflictingWithId: string;
  conflictingTime: string;
  conflictingType: string;
  conflictingTherapy: string;
  message: string;
}

export interface SessionConflictInfo {
  hasConflict: boolean;
  conflicts: SessionConflictDetail[];
}

/**
 * Detects time conflicts (exact same time or overlapping intervals) among sessions on the same day.
 * Returns a map of sessionId -> SessionConflictInfo.
 */
export function detectSessionConflicts(
  sessions: DaySession[],
  defaultDurationMinutes = 40
): Record<string, SessionConflictInfo> {
  const result: Record<string, SessionConflictInfo> = {};

  sessions.forEach((s) => {
    result[s.id] = { hasConflict: false, conflicts: [] };
  });

  for (let i = 0; i < sessions.length; i++) {
    const s1 = sessions[i];
    // Cancelled or moved sessions do not occupy the time slot
    if (s1.status === 'iptal' || s1.status === 'ertelendi') continue;

    const start1 = timeToMinutes(s1.time);
    const dur1 = s1.durationMinutes || defaultDurationMinutes;
    const end1 = start1 + dur1;

    for (let j = i + 1; j < sessions.length; j++) {
      const s2 = sessions[j];
      if (s2.status === 'iptal' || s2.status === 'ertelendi') continue;

      const start2 = timeToMinutes(s2.time);
      const dur2 = s2.durationMinutes || defaultDurationMinutes;
      const end2 = start2 + dur2;

      // Check if intervals overlap: start1 < end2 && start2 < end1
      if (start1 < end2 && start2 < end1) {
        const time1Range = `${s1.time} - ${minutesToTime(end1)}`;
        const time2Range = `${s2.time} - ${minutesToTime(end2)}`;

        const s1Therapy = s1.therapyType || 'Seans';
        const s2Therapy = s2.therapyType || 'Seans';

        result[s1.id].hasConflict = true;
        result[s1.id].conflicts.push({
          conflictingWithId: s2.id,
          conflictingTime: s2.time,
          conflictingType: s2.type,
          conflictingTherapy: s2Therapy,
          message: `${s2.time} (${time2Range}) saatindeki "${s2Therapy}" seansı ile çakışıyor`,
        });

        result[s2.id].hasConflict = true;
        result[s2.id].conflicts.push({
          conflictingWithId: s1.id,
          conflictingTime: s1.time,
          conflictingType: s1.type,
          conflictingTherapy: s1Therapy,
          message: `${s1.time} (${time1Range}) saatindeki "${s1Therapy}" seansı ile çakışıyor`,
        });
      }
    }
  }

  return result;
}

/**
 * Check if scheduling a session on targetDate at targetTime conflicts with any existing session
 */
export function checkTargetDateConflict(
  targetDateStr: string,
  targetTime: string,
  targetDurationMinutes: number,
  config: ProgramConfig,
  overrides: Record<string, DayOverride>
): { hasConflict: boolean; message?: string } {
  if (!targetDateStr || !targetTime) return { hasConflict: false };

  const [y, m, d] = targetDateStr.split('-').map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return { hasConflict: false };

  const targetDate = new Date(y, m - 1, d);
  const { sessions, isOffDay, isCustomOffReason } = getSessionsForDate(targetDate, config, overrides);

  if (isOffDay) {
    return {
      hasConflict: true,
      message: `Hedef tarih (${formatTurkishDateKey(targetDateStr)}) tatil / kapalı gün olarak işaretli (${isCustomOffReason || 'Kapalı'}).`,
    };
  }

  const newStart = timeToMinutes(targetTime);
  const newEnd = newStart + targetDurationMinutes;

  for (const s of sessions) {
    if (s.status === 'iptal' || s.status === 'ertelendi') continue;
    const sStart = timeToMinutes(s.time);
    const sDur = s.durationMinutes || 40;
    const sEnd = sStart + sDur;

    if (newStart < sEnd && sStart < newEnd) {
      const existingRange = `${s.time} - ${minutesToTime(sEnd)}`;
      return {
        hasConflict: true,
        message: `${targetTime} saatinde zaten planlı bir ders mevcut: ${existingRange} "${s.therapyType || 'Seans'}" (${s.type === 'raporlu' ? 'Raporlu' : 'Özel'}).`,
      };
    }
  }

  return { hasConflict: false };
}

/**
 * Detect conflicts in weekly recurring templates for the same weekday
 */
export function detectTemplateConflicts(
  templates: SessionTemplate[],
  defaultDurationMinutes = 40
): Record<string, { hasConflict: boolean; message?: string }> {
  const result: Record<string, { hasConflict: boolean; message?: string }> = {};

  templates.forEach((t) => {
    result[t.id] = { hasConflict: false };
  });

  for (let i = 0; i < templates.length; i++) {
    const t1 = templates[i];
    const start1 = timeToMinutes(t1.startTime);
    const dur1 = t1.durationMinutes || defaultDurationMinutes;
    const end1 = start1 + dur1;

    for (let j = i + 1; j < templates.length; j++) {
      const t2 = templates[j];
      if (t1.dayOfWeek !== t2.dayOfWeek) continue;

      const start2 = timeToMinutes(t2.startTime);
      const dur2 = t2.durationMinutes || defaultDurationMinutes;
      const end2 = start2 + dur2;

      if (start1 < end2 && start2 < end1) {
        const msg = `Aynı gün (${DAY_NAMES_TR[t1.dayOfWeek]}) saat ${t2.startTime} seansı ile çakışıyor!`;
        result[t1.id] = { hasConflict: true, message: msg };
        result[t2.id] = { hasConflict: true, message: `Aynı gün (${DAY_NAMES_TR[t2.dayOfWeek]}) saat ${t1.startTime} seansı ile çakışıyor!` };
      }
    }
  }

  return result;
}

