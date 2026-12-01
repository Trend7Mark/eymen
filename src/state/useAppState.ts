import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DayOverride, DaySession, MonthlyPaymentRecord, ProgramConfig, AttendanceStatus } from '../types';
import { DEFAULT_PROGRAM_CONFIG } from '../data/initialData';
import { getSessionsForDate, parseDateKey } from '../utils/dateUtils';
import * as api from '../lib/api';

const POLL_MS = 30000;
const CACHE_KEY = 'reha_app_cache_v1';

export interface Toast {
  id: number;
  kind: 'ok' | 'error';
  text: string;
}

function readCache(): api.AppData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useAppState() {
  const cached = readCache();
  const [config, setConfig] = useState<ProgramConfig>(
    cached?.config && Object.keys(cached.config).length ? (cached.config as ProgramConfig) : DEFAULT_PROGRAM_CONFIG
  );
  const [overrides, setOverrides] = useState<Record<string, DayOverride>>(cached?.overrides || {});
  const [payments, setPayments] = useState<Record<string, MonthlyPaymentRecord>>({});
  const [authenticated, setAuthenticated] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pending = useRef(0);

  const toast = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 2200);
  }, []);

  // ------------------------------------------------------------ yükleme
  const load = useCallback(async () => {
    try {
      const { authenticated: auth, data } = await api.fetchAll();
      if (pending.current > 0) return;
      setAuthenticated(auth);
      const same = <T,>(prev: T, next: T) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
      if (data.config && Object.keys(data.config).length) setConfig((p) => same(p, data.config as ProgramConfig));
      setOverrides((p) => same(p, data.overrides || {}));
      setPayments((p) => same(p, data.monthlyPayments || {}));
      try {
        // Ödemeler cihazda saklanmaz; sadece takvim verisi hızlı açılış için tutulur
        localStorage.setItem(CACHE_KEY, JSON.stringify({ config: data.config, overrides: data.overrides }));
      } catch {
        // yok say
      }
    } catch (err: any) {
      console.warn('Veriler alınamadı:', err?.message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(load, POLL_MS);
    const onVis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  // ------------------------------------------------------------ kaydetme
  const persist = useCallback(
    async (collection: api.Collection, id: string, value: unknown, okText?: string) => {
      pending.current += 1;
      try {
        await api.save(collection, id, value);
        if (okText) toast('ok', okText);
        return true;
      } catch (err: any) {
        if (err instanceof api.ApiError && err.code === 'unauthenticated') {
          setAuthenticated(false);
          toast('error', 'Oturum süresi doldu. Lütfen tekrar giriş yapın; değişiklik kaydedilmedi.');
        } else {
          toast('error', err?.message || 'Değişiklik kaydedilemedi.');
        }
        load();
        return false;
      } finally {
        pending.current -= 1;
      }
    },
    [load, toast]
  );

  /** O günün oturumlarını (kayıt yoksa programdan üretilenleri) döndürür. */
  const sessionsOf = useCallback(
    (dateStr: string) => overrides[dateStr]?.sessions || getSessionsForDate(parseDateKey(dateStr), config, overrides).sessions,
    [overrides, config]
  );

  const saveDay = useCallback(
    async (override: DayOverride, okText = 'Kaydedildi') => {
      const clean: DayOverride = { dateStr: override.dateStr, isOffDay: !!override.isOffDay, sessions: override.sessions || [] };
      if (override.isCustomOffReason) clean.isCustomOffReason = override.isCustomOffReason;
      if (override.dayNote) clean.dayNote = override.dayNote;
      setOverrides((p) => ({ ...p, [clean.dateStr]: clean }));
      return persist('overrides', clean.dateStr, clean, okText);
    },
    [persist]
  );

  const updateSession = useCallback(
    (dateStr: string, sessionId: string, patch: Partial<DaySession>, okText?: string) => {
      const existing = overrides[dateStr];
      const sessions = sessionsOf(dateStr).map((s) => (s.id === sessionId ? { ...s, ...patch } : s));
      return saveDay(
        { dateStr, isOffDay: existing?.isOffDay || false, isCustomOffReason: existing?.isCustomOffReason, dayNote: existing?.dayNote, sessions },
        okText
      );
    },
    [overrides, sessionsOf, saveDay]
  );

  const setStatus = useCallback(
    (dateStr: string, sessionId: string, status: AttendanceStatus) => updateSession(dateStr, sessionId, { status }, 'Durum güncellendi'),
    [updateSession]
  );

  /** Telafiye gerek yok / tamamlandı olarak işaretle (havuzdan düşer). */
  const resolveMakeup = useCallback(
    (dateStr: string, sessionId: string) => {
      const s = sessionsOf(dateStr).find((x) => x.id === sessionId);
      return updateSession(
        dateStr,
        sessionId,
        { isMakeupResolved: true, needsMakeup: false, status: s?.status === 'bekliyor' ? 'ertelendi' : s?.status },
        'Telafi listesinden çıkarıldı'
      );
    },
    [sessionsOf, updateSession]
  );

  /** İptal edilen raporlu dersi başka bir güne telafi olarak planla. */
  const scheduleMakeup = useCallback(
    async (origDate: string, origSessionId: string, targetDate: string, time: string, therapyType: string, note: string) => {
      const origSessions = sessionsOf(origDate).map((s) =>
        s.id === origSessionId ? { ...s, isMakeupResolved: true, needsMakeup: false, status: s.status === 'bekliyor' ? ('ertelendi' as const) : s.status } : s
      );
      const origOv = overrides[origDate];
      const ok1 = await saveDay({ dateStr: origDate, isOffDay: origOv?.isOffDay || false, isCustomOffReason: origOv?.isCustomOffReason, dayNote: origOv?.dayNote, sessions: origSessions });
      if (!ok1) return false;

      const target = sessionsOf(targetDate);
      const idx = target.findIndex((s) => s.time === time);
      const makeupNote = note ? `${note} (${origDate} telafisi)` : `${origDate} tarihindeki dersin telafisi.`;
      let next: DaySession[];
      if (idx !== -1) {
        // Aynı saatte ders varsa (örn. ücretli ders) o ders telafi dersine dönüşür
        next = [...target];
        next[idx] = { ...target[idx], type: 'raporlu', status: target[idx].status === 'katildi' ? 'katildi' : 'bekliyor', therapyType: therapyType || target[idx].therapyType, note: makeupNote, isMakeupForSessionId: origSessionId, originalDateStr: origDate };
      } else {
        next = [...target, { id: `makeup-${Date.now()}`, time, type: 'raporlu', status: 'bekliyor', therapyType: therapyType || 'Özel Eğitim', note: makeupNote, isMakeupForSessionId: origSessionId, originalDateStr: origDate }];
      }
      next.sort((a, b) => a.time.localeCompare(b.time));
      const tOv = overrides[targetDate];
      return saveDay({ dateStr: targetDate, isOffDay: false, isCustomOffReason: tOv?.isCustomOffReason, dayNote: tOv?.dayNote, sessions: next }, 'Telafi planlandı');
    },
    [overrides, sessionsOf, saveDay]
  );

  const saveConfig = useCallback(
    (next: ProgramConfig) => {
      setConfig(next);
      return persist('config', 'main', next, 'Ayarlar kaydedildi');
    },
    [persist]
  );

  const savePayment = useCallback(
    (rec: MonthlyPaymentRecord) => {
      setPayments((p) => ({ ...p, [rec.monthKey]: rec }));
      return persist('monthlyPayments', rec.monthKey, rec, 'Ödeme kaydedildi');
    },
    [persist]
  );

  // ------------------------------------------------------------ giriş
  const login = useCallback(
    async (username: string, password: string) => {
      await api.login(username, password);
      setAuthenticated(true);
      await load();
      toast('ok', 'Hoş geldiniz');
    },
    [load, toast]
  );

  const logout = useCallback(async () => {
    await api.logout();
    setAuthenticated(false);
    setPayments({});
    toast('ok', 'Çıkış yapıldı');
  }, [toast]);

  return useMemo(
    () => ({
      config,
      overrides,
      payments,
      authenticated,
      loaded,
      toasts,
      toast,
      sessionsOf,
      saveDay,
      updateSession,
      setStatus,
      resolveMakeup,
      scheduleMakeup,
      saveConfig,
      savePayment,
      login,
      logout,
      refresh: load,
    }),
    [config, overrides, payments, authenticated, loaded, toasts, toast, sessionsOf, saveDay, updateSession, setStatus, resolveMakeup, scheduleMakeup, saveConfig, savePayment, login, logout, load]
  );
}

export type AppState = ReturnType<typeof useAppState>;
