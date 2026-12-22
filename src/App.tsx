/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { ProgramConfig, DayOverride, DateRangeSummary, DaySession, SessionType } from './types';
import { DEFAULT_PROGRAM_CONFIG, MONTH_NAMES_TR } from './data/initialData';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import {
  generateMonthGrid,
  generateWeekGrid,
  calculateRangeSummary,
  getSessionsForDate,
  CalendarGridDay,
  formatDateKey,
} from './utils/dateUtils';
import { Header } from './components/Header';
import { ProgramCard } from './components/ProgramCard';
import { SummaryCard } from './components/SummaryCard';
import { CalendarGrid } from './components/CalendarGrid';
import { WeeklyGrid } from './components/WeeklyGrid';
import { DayDetailModal } from './components/DayDetailModal';
import { ProgramSettingsModal } from './components/ProgramSettingsModal';
import { PrintReportModal } from './components/PrintReportModal';
import { UpcomingSessionAlert } from './components/UpcomingSessionAlert';
import { MakeupPoolModal } from './components/MakeupPoolModal';
import { MonthlyPaymentModal } from './components/MonthlyPaymentModal';
import { PaymentHistoryModal } from './components/PaymentHistoryModal';
import { ParentAuthGate } from './components/ParentAuthGate';
import { ParentAuthModal } from './components/ParentAuthModal';
import { MobileTopBar, MobileTabBar } from './components/MobileNav';
import { InstallPrompt } from './components/InstallPrompt';
import { AttendanceStatsModal } from './components/AttendanceStatsModal';
import {
  QuickAttendanceModal,
  CalendarExportModal,
  ShareSummaryModal,
  BackupModal,
  ToolsCard,
  PendingAttendanceBanner,
  ToolName,
} from './components/ToolModals';
import { DocumentAlerts, DocumentsModal } from './components/DocumentsModal';
import { applyStatus, getPendingAttendance } from './utils/toolsUtils';
import { MonthlyPaymentRecord, AttendanceStatus, ReportDocument } from './types';
import { getMakeupPoolSessions, MakeupPoolItem } from './utils/dateUtils';
import { db, safeSetDoc, safeSetMany, refreshNow, doc, onSnapshot, collection, parentLogout, checkAuth, onAuthLost } from './lib/database';

const CONFIG_STORAGE_KEY = 'rehab_tracker_config_v2';
const OVERRIDES_STORAGE_KEY = 'rehab_tracker_overrides_v2';
const MONTHLY_PAYMENTS_STORAGE_KEY = 'rehab_tracker_monthly_payments_v2';
const DOCUMENTS_STORAGE_KEY = 'rehab_tracker_documents_v1';
const DARK_MODE_KEY = 'rehab_tracker_darkmode';

export default function App() {
  // 1. Program Config State
  const [config, setConfig] = useState<ProgramConfig>(() => {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_PROGRAM_CONFIG;
    } catch (e) {
      return DEFAULT_PROGRAM_CONFIG;
    }
  });

  // 2. Day Overrides State
  const [overrides, setOverrides] = useState<Record<string, DayOverride>>(() => {
    try {
      const saved = localStorage.getItem(OVERRIDES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // 2b. Monthly Payments State
  const [monthlyPayments, setMonthlyPayments] = useState<Record<string, MonthlyPaymentRecord>>(() => {
    try {
      const saved = localStorage.getItem(MONTHLY_PAYMENTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // 2c. Süreli belgeler (RAM raporu vb.)
  const [documents, setDocuments] = useState<ReportDocument[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(DOCUMENTS_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(DOCUMENTS_STORAGE_KEY, JSON.stringify(documents));
    } catch {
      // tarayıcı hafızası kapalı
    }
  }, [documents]);
  const handleSaveDocuments = async (items: ReportDocument[]): Promise<boolean> => {
    try {
      await safeSetDoc(doc(db, 'documents', 'main'), { items, updatedAt: new Date().toISOString() });
      setDocuments(items);
      return true;
    } catch {
      return false; // hata mesajı kayıt sırasında gösterildi
    }
  };

  // 3. Dark Mode State
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(DARK_MODE_KEY);
      if (saved !== null) {
        return saved === 'true';
      }
      return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch (e) {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(DARK_MODE_KEY, String(darkMode));
    } catch (e) {
      console.error(e);
    }
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // 4. Calendar Navigation State (Default to current month and year)
  const [currentYear, setCurrentYear] = useState<number>(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth());

  // 5. Date Range Summary State (Default first to last day of current month)
  const [startDate, setStartDate] = useState<string>(() => {
    const now = new Date();
    return formatDateKey(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const now = new Date();
    return formatDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  });

  // 6. View Mode State ('month' | 'week')
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [weeklyReferenceDate, setWeeklyReferenceDate] = useState<Date>(new Date());

  // 7. Navigation Tab State ('calendar' | 'reports')
  const [activeTab, setActiveTab] = useState<'calendar' | 'reports'>('calendar');

  // 8. Parent Authentication State & Action Interceptor
  // Giriş durumu sunucudaki oturumdan okunur: her cihazda bir kez giriş yapılır, 6 ay hatırlanır.
  // null = kontrol ediliyor
  const [authState, setAuthState] = useState<boolean | null>(null);
  const isParentAuthenticated = authState === true;
  const setIsParentAuthenticated = (v: boolean) => setAuthState(v);
  useEffect(() => {
    checkAuth().then((ok) => {
      if (ok === null) {
        // İnternet yok: bu cihazda daha önce giriş yapılmışsa son kayıtlı verilerle aç
        let cached = false;
        try {
          cached = !!localStorage.getItem(OVERRIDES_STORAGE_KEY);
        } catch {
          cached = false;
        }
        setAuthState(cached);
      } else {
        setAuthState(ok);
      }
    });
    return onAuthLost(() => setAuthState(false));
  }, []);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authActionTitle, setAuthActionTitle] = useState<string>('');
  const [pendingAuthCallback, setPendingAuthCallback] = useState<(() => void) | null>(null);

  const handleParentLoginSuccess = () => {
    setIsParentAuthenticated(true);
  };

  const handleAuthModalSuccess = () => {
    handleParentLoginSuccess();
    setIsAuthModalOpen(false);
    if (pendingAuthCallback) {
      const cb = pendingAuthCallback;
      setPendingAuthCallback(null);
      cb();
    }
  };

  const requireParentAuth = (actionCallback: () => void, actionName = 'Bu işlemi gerçekleştirmek') => {
    if (isParentAuthenticated) {
      actionCallback();
    } else {
      setAuthActionTitle(actionName);
      setPendingAuthCallback(() => actionCallback);
      setIsAuthModalOpen(true);
    }
  };

  const handleParentLogout = () => {
    setIsParentAuthenticated(false);
    parentLogout();
    // Kilitlenince kayıtlar bu cihazda da tutulmasın
    try {
      localStorage.removeItem(CONFIG_STORAGE_KEY);
      localStorage.removeItem(OVERRIDES_STORAGE_KEY);
      localStorage.removeItem(MONTHLY_PAYMENTS_STORAGE_KEY);
      localStorage.removeItem(DOCUMENTS_STORAGE_KEY);
    } catch (e) {
      console.error(e);
    }
    setOverrides({});
    setMonthlyPayments({});
    setDocuments([]);
    setActiveTab('calendar');
    setSelectedDayModal(null);
    setIsSettingsOpen(false);
    setIsPrintModalOpen(false);
    setIsMakeupPoolOpen(false);
    setIsMonthlyPaymentOpen(false);
    setIsPaymentHistoryOpen(false);
    setOpenTool(null);
  };

  // Modals state
  const [selectedDayModal, setSelectedDayModal] = useState<CalendarGridDay | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [isMakeupPoolOpen, setIsMakeupPoolOpen] = useState<boolean>(false);
  const [isMonthlyPaymentOpen, setIsMonthlyPaymentOpen] = useState<boolean>(false);
  const [isPaymentHistoryOpen, setIsPaymentHistoryOpen] = useState<boolean>(false);
  const [isStatsOpen, setIsStatsOpen] = useState<boolean>(false);
  const [selectedMonthForPayment, setSelectedMonthForPayment] = useState<string | null>(null);

  const [openTool, setOpenTool] = useState<ToolName | null>(null);

  // Hızlı yoklama: saati geçmiş, yoklaması girilmemiş dersler (dakikada bir yenilenir)
  const [clock, setClock] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setClock((c) => c + 1), 60000);
    return () => window.clearInterval(t);
  }, []);
  const pendingAttendance = useMemo(() => getPendingAttendance(config, overrides), [config, overrides, clock]);

  const handleMarkAttendance = async (items: { dateStr: string; sessionId: string }[], status: AttendanceStatus) => {
    const changed = applyStatus(items, status, config, overrides);
    setOverrides((prev) => ({ ...prev, ...changed }));
    const updatedAt = new Date().toISOString();
    try {
      await safeSetMany(
        Object.entries(changed).map(([dateStr, data]) => ({ ref: doc(db, 'overrides', dateStr), data: { ...data, updatedAt } }))
      );
    } catch (err) {
      console.error('Yoklama kaydedilemedi:', err);
      refreshNow(); // ekranda kaydedilmemiş yoklama kalmasın
    }
  };

  // Telafi Pool Items
  const makeupPoolItems = useMemo(() => {
    return getMakeupPoolSessions(config, overrides);
  }, [config, overrides]);

  const handleSaveMonthlyPayment = async (record: MonthlyPaymentRecord) => {
    setMonthlyPayments((prev) => ({
      ...prev,
      [record.monthKey]: record,
    }));

    try {
      await safeSetDoc(doc(db, 'monthlyPayments', record.monthKey), {
        ...record,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error saving monthly payment to Firestore:', err);
    }
  };

  const handleResolveMakeup = async (dateStr: string, sessionId: string) => {
    const existingOverride = overrides[dateStr];
    const [y, m, d] = dateStr.split('-').map(Number);
    const targetDate = new Date(y, m - 1, d);
    const defaultSessions = getSessionsForDate(targetDate, config, overrides).sessions;

    const currentSessions = existingOverride?.sessions || defaultSessions;
    const updatedSessions = currentSessions.map((s) => {
      if (s.id === sessionId) {
        const nextStatus = s.status === 'bekliyor' ? 'ertelendi' : s.status;
        return { ...s, status: nextStatus, isMakeupResolved: true, needsMakeup: false };
      }
      return s;
    });

    const newOverride: DayOverride = {
      dateStr,
      isOffDay: existingOverride?.isOffDay || false,
      sessions: updatedSessions,
    };
    if (existingOverride?.isCustomOffReason) {
      newOverride.isCustomOffReason = existingOverride.isCustomOffReason;
    }

    setOverrides((prev) => ({
      ...prev,
      [dateStr]: newOverride,
    }));

    try {
      await safeSetDoc(doc(db, 'overrides', dateStr), {
        ...newOverride,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error resolving makeup in Firestore:', err);
    }
  };

  const handleScheduleMakeup = (item: MakeupPoolItem) => {
    setIsMakeupPoolOpen(false);
    // Find or create grid day cell for item.dateStr to open in DayDetailModal
    const [y, m, d] = item.dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const daySessions = getSessionsForDate(dateObj, config, overrides);

    setSelectedDayModal({
      date: dateObj,
      dateStr: item.dateStr,
      dayNumber: d,
      isCurrentMonth: true,
      isToday: item.dateStr === formatDateKey(new Date()),
      isOffDay: daySessions.isOffDay,
      sessions: daySessions.sessions,
      isCustomOffReason: daySessions.isCustomOffReason,
    });
  };

  const handleConfirmScheduleMakeup = async (
    originalDateStr: string,
    originalSessionId: string,
    targetDateStr: string,
    targetTime: string,
    therapyType: string,
    _sessionType: SessionType,
    note: string
  ) => {
    // 1. Mark original session as resolved
    await handleResolveMakeup(originalDateStr, originalSessionId);

    // 2. Schedule new session on targetDateStr
    const existingOverride = overrides[targetDateStr];
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const targetDateObj = new Date(y, m - 1, d);
    const defaultSessions = getSessionsForDate(targetDateObj, config, overrides).sessions;
    const currentSessions = existingOverride?.sessions || defaultSessions;

    const formattedTargetTime = targetTime || '14:00';
    const existingIndex = currentSessions.findIndex((s) => s.time === formattedTargetTime);

    let updatedSessions: DaySession[];

    if (existingIndex !== -1) {
      // Hedef saatte mevcut bir ders (ücretli/özel veya varsayılan) varsa, o dersi raporlu telafi dersi olarak değiştir
      const existingSession = currentSessions[existingIndex];
      const updatedMakeupSession: DaySession = {
        ...existingSession,
        time: formattedTargetTime,
        type: 'raporlu',
        status: existingSession.status === 'katildi' ? 'katildi' : 'bekliyor',
        therapyType: therapyType || existingSession.therapyType || 'Özel Eğitim',
        note: note ? `${note} (${originalDateStr} telafisi)` : `${originalDateStr} tarihindeki telafi dersi.`,
        isMakeupForSessionId: originalSessionId,
        originalDateStr: originalDateStr,
      };

      updatedSessions = [...currentSessions];
      updatedSessions[existingIndex] = updatedMakeupSession;
    } else {
      // Hedef saatte ders yoksa yeni telafi dersi ekle
      const newMakeupSession: DaySession = {
        id: `makeup-${Date.now()}`,
        time: formattedTargetTime,
        type: 'raporlu',
        status: 'bekliyor',
        therapyType: therapyType || 'Özel Eğitim',
        note: note || `${originalDateStr} tarihindeki telafi dersi.`,
        isMakeupForSessionId: originalSessionId,
        originalDateStr: originalDateStr,
      };

      updatedSessions = [...currentSessions, newMakeupSession];
    }

    updatedSessions.sort((a, b) => a.time.localeCompare(b.time));

    const newOverride: DayOverride = {
      dateStr: targetDateStr,
      isOffDay: false,
      sessions: updatedSessions,
    };
    if (existingOverride?.isCustomOffReason) {
      newOverride.isCustomOffReason = existingOverride.isCustomOffReason;
    }

    setOverrides((prev) => ({
      ...prev,
      [targetDateStr]: newOverride,
    }));

    try {
      await safeSetDoc(doc(db, 'overrides', targetDateStr), {
        ...newOverride,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error scheduling makeup in Firestore:', err);
    }
  };


  // Firestore Realtime Subscriptions with change detection
  useEffect(() => {
    // 1. Listen for Program Config from Firebase
    const configDocRef = doc(db, 'config', 'main');
    const unsubscribeConfig = onSnapshot(
      configDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as ProgramConfig;
          setConfig((prev) => {
            if (JSON.stringify(prev) === JSON.stringify(data)) return prev;
            return data;
          });
        }
      },
      (error) => {
        console.warn('Firestore config subscription notice:', error.message);
      }
    );

    // 2. Listen for Day Overrides from Firebase
    const overridesColRef = collection(db, 'overrides');
    const unsubscribeOverrides = onSnapshot(
      overridesColRef,
      (snapshot) => {
        const newOverrides: Record<string, DayOverride> = {};
        snapshot.forEach((docSnap) => {
          newOverrides[docSnap.id] = docSnap.data() as DayOverride;
        });
        setOverrides((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(newOverrides)) return prev;
          return newOverrides;
        });
      },
      (error) => {
        console.warn('Firestore overrides subscription notice:', error.message);
      }
    );

    // 3. Listen for Monthly Payments from Firebase
    const monthlyPaymentsColRef = collection(db, 'monthlyPayments');
    const unsubscribeMonthlyPayments = onSnapshot(
      monthlyPaymentsColRef,
      (snapshot) => {
        const newMonthlyPayments: Record<string, MonthlyPaymentRecord> = {};
        snapshot.forEach((docSnap) => {
          newMonthlyPayments[docSnap.id] = docSnap.data() as MonthlyPaymentRecord;
        });
        setMonthlyPayments((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(newMonthlyPayments)) return prev;
          return newMonthlyPayments;
        });
      },
      (error) => {
        console.warn('Firestore monthlyPayments subscription notice:', error.message);
      }
    );

    // 4. Süreli belgeler
    const unsubscribeDocuments = onSnapshot(doc(db, 'documents', 'main'), (snapshot) => {
      const items: ReportDocument[] = (snapshot.exists() && snapshot.data().items) || [];
      setDocuments((prev) => (JSON.stringify(prev) === JSON.stringify(items) ? prev : items));
    });

    return () => {
      unsubscribeDocuments();
      unsubscribeConfig();
      unsubscribeOverrides();
      unsubscribeMonthlyPayments();
    };
  }, []);

  // Sync to LocalStorage (as offline fallback)
  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch (e) {
      console.error('Failed to save config:', e);
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
    } catch (e) {
      console.error('Failed to save overrides:', e);
    }
  }, [overrides]);

  useEffect(() => {
    try {
      localStorage.setItem(MONTHLY_PAYMENTS_STORAGE_KEY, JSON.stringify(monthlyPayments));
    } catch (e) {
      console.error('Failed to save monthly payments:', e);
    }
  }, [monthlyPayments]);

  // Handle Month Navigation
  const handlePrevMonth = () => {
    let newYear = currentYear;
    let newMonth = currentMonth - 1;
    if (newMonth < 0) {
      newMonth = 11;
      newYear -= 1;
    }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
    const startStr = formatDateKey(new Date(newYear, newMonth, 1));
    const endStr = formatDateKey(new Date(newYear, newMonth + 1, 0));
    setStartDate(startStr);
    setEndDate(endStr);
  };

  const handleNextMonth = () => {
    let newYear = currentYear;
    let newMonth = currentMonth + 1;
    if (newMonth > 11) {
      newMonth = 0;
      newYear += 1;
    }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
    const startStr = formatDateKey(new Date(newYear, newMonth, 1));
    const endStr = formatDateKey(new Date(newYear, newMonth + 1, 0));
    setStartDate(startStr);
    setEndDate(endStr);
  };

  const handleSelectMonth = (newMonth: number) => {
    setCurrentMonth(newMonth);
    const startStr = formatDateKey(new Date(currentYear, newMonth, 1));
    const endStr = formatDateKey(new Date(currentYear, newMonth + 1, 0));
    setStartDate(startStr);
    setEndDate(endStr);
  };

  const handleSelectYear = (newYear: number) => {
    setCurrentYear(newYear);
    const startStr = formatDateKey(new Date(newYear, currentMonth, 1));
    const endStr = formatDateKey(new Date(newYear, currentMonth + 1, 0));
    setStartDate(startStr);
    setEndDate(endStr);
  };

  const handleGoToToday = () => {
    const today = new Date();
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setStartDate(formatDateKey(new Date(today.getFullYear(), today.getMonth(), 1)));
    setEndDate(formatDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)));
  };

  // Update Session Fee from ProgramCard
  const handleUpdateFee = async (newFee: number) => {
    const newConfig = { ...config, sessionFee: newFee };
    setConfig(newConfig);
    try {
      await safeSetDoc(doc(db, 'config', 'main'), {
        ...newConfig,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error saving fee to Firestore:', err);
    }
  };

  // Save Full Config from Settings
  const handleSaveConfig = async (newConfig: ProgramConfig) => {
    setConfig(newConfig);
    setIsSettingsOpen(false);
    try {
      await safeSetDoc(doc(db, 'config', 'main'), {
        ...newConfig,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error saving config to Firestore:', err);
    }
  };

  // Save Day Override from Modal
  const handleSaveDayOverride = async (
    dateStr: string,
    isOffDay: boolean,
    customReason: string,
    sessions: DaySession[]
  ) => {
    const newOverride: DayOverride = {
      dateStr,
      isOffDay,
      sessions,
    };
    if (customReason) {
      newOverride.isCustomOffReason = customReason;
    }

    setOverrides((prev) => ({
      ...prev,
      [dateStr]: newOverride,
    }));

    try {
      await safeSetDoc(doc(db, 'overrides', dateStr), {
        ...newOverride,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error saving override to Firestore:', err);
    }
  };

  // Quick Session Status Update (e.g. from Weekly Grid)
  const handleQuickUpdateSessionStatus = async (
    dateStr: string,
    sessionId: string,
    newStatus: any
  ) => {
    const existingOverride = overrides[dateStr];
    const [y, m, d] = dateStr.split('-').map(Number);
    const targetDate = new Date(y, m - 1, d);
    const defaultSessions = getSessionsForDate(targetDate, config, overrides).sessions;

    const currentSessions = existingOverride?.sessions || defaultSessions;
    const updatedSessions = currentSessions.map((s) =>
      s.id === sessionId ? { ...s, status: newStatus } : s
    );

    const newOverride: DayOverride = {
      dateStr,
      isOffDay: existingOverride?.isOffDay || false,
      sessions: updatedSessions,
    };
    if (existingOverride?.isCustomOffReason) {
      newOverride.isCustomOffReason = existingOverride.isCustomOffReason;
    }

    setOverrides((prev) => ({
      ...prev,
      [dateStr]: newOverride,
    }));

    try {
      await safeSetDoc(doc(db, 'overrides', dateStr), {
        ...newOverride,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error saving status update to Firestore:', err);
    }
  };

  // Generate Month Grid
  const monthGrid = useMemo(() => {
    return generateMonthGrid(currentYear, currentMonth, config, overrides);
  }, [currentYear, currentMonth, config, overrides]);

  // Generate Week Grid
  const weekGrid = useMemo(() => {
    return generateWeekGrid(weeklyReferenceDate, config, overrides);
  }, [weeklyReferenceDate, config, overrides]);

  // Compute Date Range Summary
  const rangeSummary: DateRangeSummary = useMemo(() => {
    return calculateRangeSummary(startDate, endDate, config, overrides, monthlyPayments);
  }, [startDate, endDate, config, overrides, monthlyPayments]);

  const currentMonthKey = useMemo(() => {
    return startDate.slice(0, 7); // YYYY-MM e.g. "2026-08"
  }, [startDate]);

  const targetPaymentMonthKey = selectedMonthForPayment || currentMonthKey;

  const targetMonthSummary = useMemo(() => {
    const [yStr, mStr] = targetPaymentMonthKey.split('-');
    const y = parseInt(yStr, 10);
    const mIdx = parseInt(mStr, 10) - 1;
    const startDateStr = `${targetPaymentMonthKey}-01`;
    const lastDay = new Date(y, mIdx + 1, 0).getDate();
    const endDateStr = `${targetPaymentMonthKey}-${String(lastDay).padStart(2, '0')}`;
    return calculateRangeSummary(startDateStr, endDateStr, config, overrides, monthlyPayments);
  }, [targetPaymentMonthKey, config, overrides, monthlyPayments]);

  // Giriş yapılmadan uygulamanın hiçbir bölümü gösterilmez
  if (authState !== true) {
    return (
      <div className={`min-h-screen w-full ${darkMode ? 'dark' : ''} bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans flex items-center justify-center pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]`}>
        {authState === null ? (
          <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
            <div className="h-10 w-10 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin" />
            <span className="text-sm font-semibold">Yükleniyor…</span>
          </div>
        ) : (
          <ParentAuthGate childName="" onSuccess={handleParentLoginSuccess} />
        )}
      </div>
    );
  }

  return (
    <div className={`min-h-screen w-full overflow-x-hidden ${darkMode ? 'dark' : ''} bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200`}>
      <div className="max-w-6xl mx-auto px-3 pt-0 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] sm:px-6 md:p-6 lg:p-8 overflow-x-hidden print:hidden">
        {/* Telefon: uygulama üst çubuğu */}
        <MobileTopBar
          childName={config.childName}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          isParentAuthenticated={isParentAuthenticated}
          onParentLogout={handleParentLogout}
        />

        <InstallPrompt />

        {/* Bilgisayar: başlık ve sekmeler */}
        <div className="hidden md:block">
        <Header
          childName={config.childName}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          activeTab={activeTab}
          onTabChange={(tab) => {
            if (tab === 'reports' && !isParentAuthenticated) {
              requireParentAuth(() => setActiveTab('reports'), 'Hesaplama ve Raporlama');
              return;
            }
            setActiveTab(tab);
          }}
          isParentAuthenticated={isParentAuthenticated}
          onParentLogout={handleParentLogout}
          onOpenParentLogin={() => {
            setAuthActionTitle('');
            setPendingAuthCallback(null);
            setIsAuthModalOpen(true);
          }}
          onOpenStats={() => setIsStatsOpen(true)}
        />
        </div>

        {/* Tab 1: Seans Takvimi (Anasayfa) */}
        {activeTab === 'calendar' && (
          <div className="space-y-4 sm:space-y-6">
            {/* Daily Session Top Banner & Push Notifications */}
            <UpcomingSessionAlert
              days={monthGrid}
              onSelectDay={(day) => setSelectedDayModal(day)}
              isParentAuthenticated={isParentAuthenticated}
            />

            <DocumentAlerts documents={documents} onOpen={() => setOpenTool('documents')} />

            <PendingAttendanceBanner count={pendingAttendance.length} onOpen={() => setOpenTool('attendance')} />

            {/* Rehabilitation Program Card */}
            <ProgramCard
              config={config}
              onOpenSettings={() => setIsSettingsOpen(true)}
              isParentAuthenticated={isParentAuthenticated}
            />

            {/* View Switcher & Month Navigation Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-2 sm:p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
                <button
                  onClick={() => setViewMode('month')}
                  className={`px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    viewMode === 'month'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>🗓️ Aylık Görünüm</span>
                </button>

                <button
                  onClick={() => setViewMode('week')}
                  className={`px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    viewMode === 'week'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>📅 Haftalık Görünüm</span>
                </button>
              </div>

              {/* Month / Year Navigator Controls */}
              {viewMode === 'month' && (
                <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                  <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
                    <button
                      onClick={handlePrevMonth}
                      className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition text-slate-700 dark:text-slate-200 cursor-pointer"
                      title="Önceki Ay"
                    >
                      <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>

                    <div className="flex items-center gap-1 px-1">
                      <select
                        value={currentMonth}
                        onChange={(e) => handleSelectMonth(Number(e.target.value))}
                        className="bg-transparent font-extrabold text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none cursor-pointer hover:bg-white/60 dark:hover:bg-slate-700/60 rounded px-1.5 py-0.5"
                        title="Ay Seç"
                      >
                        {MONTH_NAMES_TR.map((name, idx) => (
                          <option key={name} value={idx} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                            {name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={currentYear}
                        onChange={(e) => handleSelectYear(Number(e.target.value))}
                        className="bg-transparent font-extrabold text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none cursor-pointer hover:bg-white/60 dark:hover:bg-slate-700/60 rounded px-1.5 py-0.5"
                        title="Yıl Seç (2024 - 2030)"
                      >
                        {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                          <option key={yr} value={yr} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                            {yr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={handleNextMonth}
                      className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition text-slate-700 dark:text-slate-200 cursor-pointer"
                      title="Sonraki Ay"
                    >
                      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  </div>

                  <button
                    onClick={handleGoToToday}
                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold transition shadow-2xs cursor-pointer shrink-0"
                  >
                    Bugün
                  </button>
                </div>
              )}
            </div>

            {/* Main Content Area: Weekly Grid or Monthly Calendar */}
            {viewMode === 'week' ? (
              <WeeklyGrid
                weekDays={weekGrid}
                currentWeekReferenceDate={weeklyReferenceDate}
                onChangeWeek={(delta) =>
                  setWeeklyReferenceDate((prev) => {
                    const n = new Date(prev);
                    n.setDate(n.getDate() + delta * 7);
                    return n;
                  })
                }
                onGoToCurrentWeek={() => setWeeklyReferenceDate(new Date())}
                onSelectDay={(day) => setSelectedDayModal(day)}
                onQuickUpdateSessionStatus={handleQuickUpdateSessionStatus}
                isParentAuthenticated={isParentAuthenticated}
              />
            ) : (
              <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
                <CalendarGrid
                  days={monthGrid}
                  onSelectDay={(day) => setSelectedDayModal(day)}
                  isParentAuthenticated={isParentAuthenticated}
                />
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Hesaplama & Raporlama (Ebeveyn Korumalı) */}
        {activeTab === 'reports' && (
          !isParentAuthenticated ? (
            <ParentAuthGate
              childName={config.childName}
              onSuccess={handleParentLoginSuccess}
              onCancel={() => setActiveTab('calendar')}
            />
          ) : (
            <div className="space-y-4 sm:space-y-6">
              {/* Parent Auth Active Notification Bar */}
              <div className="hidden md:flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">👨‍👩‍👦</span>
                  <div>
                    <strong className="block text-emerald-950 dark:text-emerald-100">
                      Ebeveyn Yetkili Erişimi Aktif (Anne & Baba)
                    </strong>
                    <span className="text-emerald-700 dark:text-emerald-400 text-[11px]">
                      Hesaplama, ödeme takibi ve resmi raporlama dökümü veli kontrolüne açıktır.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleParentLogout}
                  className="self-end sm:self-auto px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100/70 dark:hover:bg-slate-700 text-emerald-900 dark:text-emerald-200 font-bold transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  <Lock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>Oturumu Kilitle</span>
                </button>
              </div>

              <SummaryCard
                startDate={startDate}
                endDate={endDate}
                onStartDateChange={setStartDate}
                onEndDateChange={setEndDate}
                summary={rangeSummary}
                onCalculate={() => {
                  // Recalculate summary automatically done by useMemo
                }}
                onExportPdf={() => setIsPrintModalOpen(true)}
                onOpenMakeupPool={() => setIsMakeupPoolOpen(true)}
                onOpenMonthlyPayment={() => {
                  setSelectedMonthForPayment(null);
                  setIsMonthlyPaymentOpen(true);
                }}
                onOpenPaymentHistory={() => setIsPaymentHistoryOpen(true)}
                onOpenStats={() => setIsStatsOpen(true)}
              />

              <ToolsCard pendingCount={pendingAttendance.length} onOpen={setOpenTool} />
            </div>
          )
        )}
      </div>

      {/* Telefon: alt sekme çubuğu */}
      <MobileTabBar
        activeTab={activeTab}
        isParentAuthenticated={isParentAuthenticated}
        onSelectCalendar={() => {
          setActiveTab('calendar');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectReports={() => {
          if (!isParentAuthenticated) {
            requireParentAuth(() => setActiveTab('reports'), 'Hesaplama ve Raporlama');
            return;
          }
          setActiveTab('reports');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenStats={() => setIsStatsOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenParentLogin={() => {
          setAuthActionTitle('');
          setPendingAuthCallback(null);
          setIsAuthModalOpen(true);
        }}
      />

      {/* Day Detail Modal */}
      {selectedDayModal && (
        <DayDetailModal
          day={selectedDayModal}
          childName={config.childName}
          defaultFee={config.sessionFee}
          config={config}
          overrides={overrides}
          onClose={() => setSelectedDayModal(null)}
          onSaveDayOverride={handleSaveDayOverride}
          onConfirmScheduleMakeup={handleConfirmScheduleMakeup}
        />
      )}

      {/* Program Settings Modal */}
      {isSettingsOpen && (
        <ProgramSettingsModal
          config={config}
          onClose={() => setIsSettingsOpen(false)}
          onSaveConfig={handleSaveConfig}
        />
      )}

      {/* Print / PDF Modal */}
      {isPrintModalOpen && (
        <PrintReportModal
          summary={rangeSummary}
          config={config}
          overrides={overrides}
          onClose={() => setIsPrintModalOpen(false)}
        />
      )}

      {/* Monthly Payment Modal */}
      {isMonthlyPaymentOpen && (
        <MonthlyPaymentModal
          key={targetPaymentMonthKey}
          monthKey={targetPaymentMonthKey}
          calculatedTotalFee={targetMonthSummary.totalFee}
          ozelSessionCount={targetMonthSummary.ozelCount}
          existingRecord={monthlyPayments[targetPaymentMonthKey]}
          onSave={handleSaveMonthlyPayment}
          onClose={() => {
            setIsMonthlyPaymentOpen(false);
            setSelectedMonthForPayment(null);
          }}
        />
      )}

      {/* Payment History Modal */}
      {isPaymentHistoryOpen && (
        <PaymentHistoryModal
          monthlyPayments={monthlyPayments}
          config={config}
          overrides={overrides}
          onClose={() => setIsPaymentHistoryOpen(false)}
          onOpenMonthPayment={(mKey) => {
            setSelectedMonthForPayment(mKey);
            setIsMonthlyPaymentOpen(true);
          }}
        />
      )}

      {/* Attendance & Participation Statistics Panel */}
      {isStatsOpen && (
        <AttendanceStatsModal
          config={config}
          overrides={overrides}
          currentYear={currentYear}
          currentMonth={currentMonth}
          onClose={() => setIsStatsOpen(false)}
        />
      )}

      {/* Makeup Pool Modal */}
      {isMakeupPoolOpen && (
        <MakeupPoolModal
          items={makeupPoolItems}
          config={config}
          overrides={overrides}
          onClose={() => setIsMakeupPoolOpen(false)}
          onResolveMakeup={handleResolveMakeup}
          onScheduleMakeup={handleScheduleMakeup}
          onConfirmScheduleMakeup={handleConfirmScheduleMakeup}
        />
      )}

      {openTool === 'attendance' && (
        <QuickAttendanceModal items={pendingAttendance} onMark={handleMarkAttendance} onClose={() => setOpenTool(null)} />
      )}
      {openTool === 'documents' && (
        <DocumentsModal documents={documents} onSave={handleSaveDocuments} onClose={() => setOpenTool(null)} />
      )}
      {openTool === 'calendar' && <CalendarExportModal config={config} overrides={overrides} onClose={() => setOpenTool(null)} />}
      {openTool === 'share' && (
        <ShareSummaryModal
          monthKey={currentMonthKey}
          config={config}
          overrides={overrides}
          monthlyPayments={monthlyPayments}
          onClose={() => setOpenTool(null)}
        />
      )}
      {openTool === 'backup' && (
        <BackupModal
          config={config}
          overrides={overrides}
          monthlyPayments={monthlyPayments}
          documents={documents}
          onClose={() => setOpenTool(null)}
        />
      )}

      {/* Parent Authentication Modal for protected actions */}
      <ParentAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingAuthCallback(null);
        }}
        onSuccess={handleAuthModalSuccess}
        childName={config.childName}
        actionTitle={authActionTitle}
      />

    </div>
  );
}
