import React, { useState, useEffect } from 'react';
import { Clock, Bell, CheckCircle2, ArrowRight, BellRing, Sparkles, AlertCircle, Calendar, AlertTriangle } from 'lucide-react';
import { CalendarGridDay, isCanceledOrRescheduled } from '../utils/dateUtils';
import { getTherapyIcon } from '../data/initialData';

interface UpcomingSessionAlertProps {
  days: CalendarGridDay[];
  onSelectDay: (day: CalendarGridDay) => void;
  isParentAuthenticated?: boolean;
}

export const UpcomingSessionAlert: React.FC<UpcomingSessionAlertProps> = ({
  days,
  onSelectDay,
  isParentAuthenticated = false,
}) => {
  const [now, setNow] = useState<Date>(new Date());
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [notificationSentToday, setNotificationSentToday] = useState<boolean>(false);

  // Refresh current time every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Find today's grid cell
  const todayCell = days.find((d) => d.isToday);

  // Handle push notification trigger for today
  useEffect(() => {
    if (!todayCell || todayCell.isOffDay || todayCell.sessions.length === 0) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted' || notificationSentToday) return;

    // Check if we already notified today in this browser session
    const todayStr = new Date().toISOString().split('T')[0];
    const lastNotified = localStorage.getItem('last_daily_notification_date');

    if (lastNotified !== todayStr) {
      const sessionCount = todayCell.sessions.length;
      const firstSession = todayCell.sessions[0];

      try {
        new Notification('📅 Bugün Rehabilitasyon Seansınız Var!', {
          body: `Bugün toplam ${sessionCount} ders seansı bulunmaktadır. İlk ders saat ${firstSession.time}'da (${firstSession.therapyType || 'Genel'}).`,
          icon: '/favicon.ico',
        });
        localStorage.setItem('last_daily_notification_date', todayStr);
        setNotificationSentToday(true);
      } catch (err) {
        console.error('Notification trigger error:', err);
      }
    }
  }, [todayCell, notificationSentToday]);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Tarayıcınız masaüstü/mobil bildirimleri desteklememektedir.');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);

      if (permission === 'granted' && todayCell && !todayCell.isOffDay && todayCell.sessions.length > 0) {
        const sessionCount = todayCell.sessions.length;
        const firstSession = todayCell.sessions[0];
        new Notification('🔔 Bildirimler Etkinleştirildi!', {
          body: `Bugün ${sessionCount} seansınız var. İlk ders: ${firstSession.time} - ${firstSession.therapyType || 'Genel Seans'}`,
        });
      } else if (permission === 'granted') {
        new Notification('🔔 Bildirimler Etkinleştirildi!', {
          body: 'Bugünkü seanslarınız için günlük bildirim alacaksınız.',
        });
      }
    } catch (e) {
      console.error('Error requesting notification permission:', e);
    }
  };

  if (!todayCell) return null;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const hasSessions = !todayCell.isOffDay && todayCell.sessions.length > 0;

  // Categorize today's sessions
  const sessionStates = hasSessions
    ? todayCell.sessions.map((s) => {
        const [h, m] = s.time.split(':').map((num) => parseInt(num, 10));
        const startMins = h * 60 + (m || 0);
        const duration = s.durationMinutes || 40;
        const endMins = startMins + duration;

        const isCanceled = isCanceledOrRescheduled(s.status);
        const isActive = currentMinutes >= startMins && currentMinutes < endMins && !isCanceled && s.status !== 'gelmedi';
        const isUpcoming = currentMinutes < startMins && !isCanceled && s.status !== 'gelmedi';
        const isPassed = currentMinutes >= endMins;
        const isGelmedi = !isCanceled && (s.status === 'gelmedi' || (isPassed && s.status === 'bekliyor'));
        const minsLeft = startMins - currentMinutes;

        return {
          session: s,
          startMins,
          endMins,
          isActive,
          isUpcoming,
          isPassed,
          isGelmedi,
          minsLeft,
          duration,
        };
      })
    : [];

  const activeSession = sessionStates.find((st) => st.isActive);
  const nextUpcomingSession = sessionStates
    .filter((st) => st.isUpcoming)
    .sort((a, b) => a.startMins - b.startMins)[0];

  // Helper to get color theme for active session based on session type:
  // - Raporlu -> Green (Emerald)
  // - Telafi -> Lila (Purple)
  // - Özel Ücretli -> Blue (Mavi)
  const getSessionColorTheme = (s: typeof sessionStates[0]['session']) => {
    const isTelafi =
      s.type === 'telafi' ||
      !!s.isMakeupForSessionId ||
      !!s.originalDateStr ||
      (!!s.note && s.note.toLowerCase().includes('telafi'));

    if (isTelafi) {
      return {
        type: 'telafi',
        label: 'Telafi Seansı',
        headerEmoji: '🟣',
        headerBadgeBg: 'bg-purple-200 dark:bg-purple-900/90 text-purple-950 dark:text-purple-100 border border-purple-300 dark:border-purple-700',
        bannerBg: 'bg-purple-100/90 dark:bg-purple-950/70 border-2 border-purple-400 dark:border-purple-600',
        pingBg: 'bg-purple-500',
        dotBg: 'bg-purple-600',
        headerText: 'text-purple-900 dark:text-purple-200',
        titleText: 'text-purple-950 dark:text-purple-100',
        pillBg: 'bg-purple-200 dark:bg-purple-800 text-purple-950 dark:text-purple-100 border-purple-300 dark:border-purple-700',
        cardBg: 'bg-purple-100 dark:bg-purple-900/60 text-purple-950 dark:text-purple-100 font-extrabold border-2 border-purple-400 dark:border-purple-600 shadow-xs',
      };
    }

    if (s.type === 'raporlu') {
      return {
        type: 'raporlu',
        label: 'Raporlu Seans',
        headerEmoji: '🟢',
        headerBadgeBg: 'bg-emerald-200 dark:bg-emerald-900/90 text-emerald-950 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-700',
        bannerBg: 'bg-emerald-100/90 dark:bg-emerald-950/70 border-2 border-emerald-400 dark:border-emerald-600',
        pingBg: 'bg-emerald-500',
        dotBg: 'bg-emerald-600',
        headerText: 'text-emerald-900 dark:text-emerald-200',
        titleText: 'text-emerald-950 dark:text-emerald-100',
        pillBg: 'bg-emerald-200 dark:bg-emerald-800 text-emerald-950 dark:text-emerald-100 border-emerald-300 dark:border-emerald-700',
        cardBg: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-950 dark:text-emerald-100 font-extrabold border-2 border-emerald-400 dark:border-emerald-600 shadow-xs',
      };
    }

    // Default: Özel Ücretli (Mavi)
    return {
      type: 'ozel',
      label: 'Özel Ücretli Seans',
      headerEmoji: '🔵',
      headerBadgeBg: 'bg-blue-200 dark:bg-blue-900/90 text-blue-950 dark:text-blue-100 border border-blue-300 dark:border-blue-700',
      bannerBg: 'bg-blue-100/90 dark:bg-blue-950/70 border-2 border-blue-400 dark:border-blue-600',
      pingBg: 'bg-blue-500',
      dotBg: 'bg-blue-600',
      headerText: 'text-blue-900 dark:text-blue-200',
      titleText: 'text-blue-950 dark:text-blue-100',
      pillBg: 'bg-blue-200 dark:bg-blue-800 text-blue-950 dark:text-blue-100 border-blue-300 dark:border-blue-700',
      cardBg: 'bg-blue-100 dark:bg-blue-900/60 text-blue-950 dark:text-blue-100 font-extrabold border-2 border-blue-400 dark:border-blue-600 shadow-xs',
    };
  };

  const activeTheme = activeSession ? getSessionColorTheme(activeSession.session) : null;

  return (
    <div className="w-full mb-6">
      {/* Prominent Daily Banner Component */}
      <div className="rounded-2xl shadow-sm border p-4 sm:p-5 relative overflow-hidden transition-all bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800">
        {/* Top Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 mb-3 border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              <Clock className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-md ${
                    hasSessions
                      ? activeSession && activeTheme
                        ? `${activeTheme.headerBadgeBg} font-black animate-pulse shadow-xs`
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-extrabold'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {hasSessions
                    ? activeSession && activeTheme
                      ? `${activeTheme.headerEmoji} ÇOCUK ŞU AN DERSTE`
                      : `📌 BUGÜN ${todayCell.sessions.length} SEANS VAR`
                    : '💤 BUGÜN DERS YOK'}
                </span>

                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden md:inline">
                  {now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-black mt-0.5 truncate text-slate-900 dark:text-slate-100">
                {hasSessions
                  ? `Bugünün Ders Programı (${todayCell.sessions.length} Seans — 40'ar Dk)`
                  : todayCell.isOffDay
                  ? todayCell.isCustomOffReason || 'Bugün Çalışma Günü Değil (Tatil)'
                  : 'Bugün için planlanmış seans bulunmamaktadır.'}
              </h2>
            </div>
          </div>

          {/* Action Buttons: Push Notification Toggle & Manage Day */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Browser Push Notification Permission Button */}
            <button
              onClick={requestNotificationPermission}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                notificationPermission === 'granted'
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-200'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 shadow-2xs'
              }`}
              title={
                notificationPermission === 'granted'
                  ? 'Günlük anlık masaüstü/mobil bildirimler aktif'
                  : 'Tarayıcı bildirimlerini etkinleştir'
              }
            >
              <Bell className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
              <span>
                {notificationPermission === 'granted' ? 'Bildirimler Aktif' : 'Bildirimleri Aç'}
              </span>
            </button>

            {/* Manage Day Modal Button */}
            <button
              onClick={() => onSelectDay(todayCell)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer shadow-xs bg-blue-600 hover:bg-blue-700 text-white"
            >
              <span>Günü Yönet</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Active or Next Upcoming Highlight Sub-Banner */}
        {activeSession && activeTheme ? (
          <div className={`${activeTheme.bannerBg} rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 mb-3 animate-pulse shadow-xs`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative flex h-3.5 w-3.5 shrink-0">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${activeTheme.pingBg} opacity-75`}></span>
                <span className={`relative inline-flex rounded-full h-3.5 w-3.5 ${activeTheme.dotBg}`}></span>
              </span>
              <div className="min-w-0">
                <div className={`text-[10px] sm:text-xs font-black uppercase ${activeTheme.headerText} tracking-wider`}>
                  {activeTheme.headerEmoji} CANLI SEANS: ÇOCUK ŞU AN DERSTE
                </div>
                <div className={`text-sm sm:text-base font-extrabold ${activeTheme.titleText} truncate`}>
                  {activeSession.session.time} — {activeSession.session.therapyType || activeTheme.label} (40 Dk)
                </div>
              </div>
            </div>
            <span className={`text-xs font-black ${activeTheme.pillBg} border px-3 py-1 rounded-lg shrink-0 shadow-2xs flex items-center gap-1.5`}>
              <span>{getTherapyIcon(activeSession.session.therapyType)}</span>
              <span>Şu An Derste</span>
            </span>
          </div>
        ) : nextUpcomingSession ? (
          <div className="bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-800/80 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 mb-3 shadow-2xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 rounded-lg shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-extrabold uppercase text-purple-800 dark:text-purple-300 tracking-wider">
                  SIRADAKİ YAKLAŞAN DERS SEANSI
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {nextUpcomingSession.session.time} — {nextUpcomingSession.session.therapyType || (nextUpcomingSession.session.type === 'raporlu' ? 'Raporlu Seans' : 'Özel Ücretli')} (40 Dk)
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-xs font-extrabold text-purple-900 dark:text-purple-200 bg-purple-100 dark:bg-purple-950/90 border border-purple-200 dark:border-purple-800 px-3 py-1 rounded-lg shadow-2xs">
                {nextUpcomingSession.minsLeft > 0
                  ? `${nextUpcomingSession.minsLeft} dk sonra başlıyor`
                  : 'Başlamak üzere'}
              </span>
            </div>
          </div>
        ) : null}

        {/* List of Today's Sessions Grid */}
        {hasSessions && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {sessionStates.map(({ session, isActive, isUpcoming, isGelmedi, minsLeft }) => {
              const itemTheme = getSessionColorTheme(session);

              return (
                <div
                  key={session.id}
                  onClick={() => {
                    if (isParentAuthenticated && todayCell) {
                      onSelectDay(todayCell);
                    }
                  }}
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                    isParentAuthenticated ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isGelmedi
                      ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-950 dark:text-rose-100 border-2 border-rose-400 dark:border-rose-700 font-black shadow-xs'
                      : isActive
                      ? itemTheme.cardBg
                      : session.status === 'katildi'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 border-emerald-300 dark:border-emerald-800 font-bold'
                      : session.status === 'iptal'
                      ? 'bg-rose-50/80 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 line-through'
                      : session.status === 'hastalik'
                      ? 'bg-purple-100/80 dark:bg-purple-950/60 text-purple-950 dark:text-purple-200 border-purple-300 dark:border-purple-800 font-bold'
                      : isUpcoming
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-purple-300 dark:border-purple-800 hover:border-purple-500 font-bold shadow-2xs'
                      : 'bg-white/90 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm shrink-0">{getTherapyIcon(session.therapyType)}</span>
                    <div className="min-w-0">
                      <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                        <span>{session.time}</span>
                        <span className="text-[10px] opacity-75">
                          ({session.type === 'raporlu' ? 'Raporlu' : 'Özel'})
                        </span>
                      </div>
                      <div className="text-[11px] opacity-90 truncate text-slate-600 dark:text-slate-300">
                        {session.therapyType || 'Genel Seans'} (40 dk)
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {isGelmedi ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-black bg-rose-600 text-white flex items-center gap-1 shadow-xs animate-pulse">
                        <AlertTriangle className="w-3 h-3 text-white" /> Gelmedi
                      </span>
                    ) : isActive ? (
                      <span className={`text-[10px] ${itemTheme.pillBg} border px-2 py-0.5 rounded font-black uppercase tracking-wider shadow-2xs animate-pulse`}>
                        Şu An Derste
                      </span>
                    ) : session.status === 'katildi' ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-black bg-emerald-600 text-white flex items-center gap-1 shadow-2xs">
                        <CheckCircle2 className="w-3 h-3 text-white" /> Tamamlandı
                      </span>
                    ) : session.status === 'iptal' ? (
                      <span className="text-[10px] font-bold text-rose-500 dark:text-rose-400">İptal</span>
                    ) : session.status === 'hastalik' ? (
                      <span className="text-[10px] font-bold text-purple-800 dark:text-purple-300">🤒 İzinli</span>
                    ) : isUpcoming ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-900 dark:text-purple-200 border border-purple-300 dark:border-purple-700">
                        {minsLeft > 0 ? `${minsLeft} dk` : 'Hazır'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Bekliyor</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
