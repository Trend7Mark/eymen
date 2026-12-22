export type SessionType = 'raporlu' | 'ozel' | 'telafi';

export type AttendanceStatus =
  | 'bekliyor'
  | 'katildi'
  | 'gelmedi'
  | 'iptal'
  | 'hastalik'
  | 'ogretmen_izin'
  | 'kar_tatili'
  | 'veli_izin'
  | 'kurum_kapali'
  | 'ertelendi'
  | 'telafi';

export type PaymentStatus = 'bekliyor' | 'odendi' | 'kismi';

export type PaymentMethod = 'elden' | 'eft' | 'kredi_karti' | 'diger';

export interface MonthlyPaymentRecord {
  monthKey: string; // YYYY-MM (e.g. "2026-08")
  status: PaymentStatus; // 'bekliyor' | 'odendi' | 'kismi'
  totalFeeCalculated: number;
  paidAmount: number;
  paymentDate?: string; // YYYY-MM-DD
  paymentMethod?: PaymentMethod; // 'elden' | 'eft' | 'kredi_karti' | 'diger'
  note?: string; // e.g. "Dekont No: 12345" or "Elden teslim alındı"
  updatedAt?: string;
}

/** Süreli belge (RAM raporu, sağlık kurulu raporu...) */
export interface ReportDocument {
  id: string;
  name: string;
  endDate: string; // YYYY-MM-DD
  note?: string;
}

export interface TherapyCategory {
  id: string;
  name: string;
  color: string;
  icon?: string;
}

export interface SessionTemplate {
  id: string;
  dayOfWeek: number; // 0: Pazar, 1: Pazartesi, ..., 6: Cumartesi
  startTime: string; // e.g. "09:00"
  durationMinutes: number; // e.g. 60
  type: SessionType;
  therapyCategory?: string; // e.g. "Fizyoterapi"
  fee?: number; // Bu dersin ücreti (özel ders); yoksa genel seans ücreti kullanılır
  feeFrom?: string; // YYYY-MM-DD: ücret bu tarihten itibaren geçerli (öncesinde genel ücret)
}

export interface ProgramConfig {
  childName: string;
  sessionFee: number; // TL per ozel session
  workingDays: number[]; // e.g. [2, 3, 4, 5, 6] (Salı - Cumartesi)
  offDays: number[]; // e.g. [0, 1] (Pazar, Pazartesi)
  templates: SessionTemplate[];
}

export interface DaySession {
  id: string;
  time: string; // e.g. "09:00"
  durationMinutes?: number; // e.g. 40
  type: SessionType;
  title?: string;
  therapyType?: string;
  status: AttendanceStatus;
  note?: string;
  feeOverride?: number;
  needsMakeup?: boolean; // For raporlu sessions: true if telafi is requested/enabled
  isMakeupForSessionId?: string; // ID or Date of original canceled session
  originalDateStr?: string; // YYYY-MM-DD string of original canceled session
  isMakeupResolved?: boolean; // Flag on original session if makeup was completed
}

export interface CrossMonthMakeupNote {
  makeupDateStr: string; // YYYY-MM-DD e.g. "2026-08-10"
  originalDateStr: string; // YYYY-MM-DD e.g. "2026-07-15"
  therapyType?: string;
  time?: string;
  note?: string;
}

export interface DayOverride {
  dateStr: string; // YYYY-MM-DD
  isOffDay?: boolean;
  isCustomOffReason?: string;
  sessions?: DaySession[];
  dayNote?: string;
}

export interface DateRangeSummary {
  startDate: string;
  endDate: string;
  raporluCount: number;
  raporluHours: number;
  ozelCount: number;
  ozelHours: number;
  totalFee: number;
  paidTotalFee: number;
  pendingTotalFee: number;
  attendedOzelCount: number;
  canceledOzelCount: number;
  unresolvedMakeupCount: number;
  monthlyPaymentRecord?: MonthlyPaymentRecord;
  crossMonthMakeups?: CrossMonthMakeupNote[];
}


