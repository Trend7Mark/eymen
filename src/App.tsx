import React, { useEffect, useMemo, useState } from 'react';
import { Home, CalendarDays, RefreshCw, Wallet, Settings as SettingsIcon, Share, Download } from 'lucide-react';
import { useAppState } from './state/useAppState';
import { getMakeupPoolSessions } from './utils/dateUtils';
import { IS_PREVIEW } from './lib/api';
import { TodayScreen } from './screens/TodayScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { MakeupScreen } from './screens/MakeupScreen';
import { PaymentsScreen } from './screens/PaymentsScreen';
import { SettingsScreen, ThemePref } from './screens/SettingsScreen';
import { DaySheet } from './ui/DaySheet';
import { LoginSheet } from './ui/session';
import { Button, Sheet, Toasts } from './ui/kit';

type Tab = 'today' | 'calendar' | 'makeup' | 'payments' | 'settings';

const THEME_KEY = 'reha_theme';

function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export default function App() {
  const app = useAppState();
  const [tab, setTab] = useState<Tab>('today');
  const [day, setDay] = useState<string | null>(null);
  const [login, setLogin] = useState<{ reason: string; then?: () => void } | null>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [installEvt, setInstallEvt] = useState<any>(null);
  const [theme, setTheme] = useState<ThemePref>(readTheme);

  // ------------------------------------------------------------ tema
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14110f' : '#f8f4ed');
    };
    apply();
    mq.addEventListener('change', apply);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // yok say
    }
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  // ------------------------------------------------------------ kurulum (Android)
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e);
    };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  const makeupCount = useMemo(() => getMakeupPoolSessions(app.config, app.overrides).length, [app.config, app.overrides]);

  const requireLogin = (reason: string, then?: () => void) => setLogin({ reason, then });

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const tabs: { key: Tab; label: string; icon: React.ElementType; badge?: number }[] = [
    { key: 'today', label: 'Bugün', icon: Home },
    { key: 'calendar', label: 'Takvim', icon: CalendarDays },
    { key: 'makeup', label: 'Telafi', icon: RefreshCw, badge: makeupCount },
    { key: 'payments', label: 'Ödeme', icon: Wallet },
    { key: 'settings', label: 'Ayarlar', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <Toasts toasts={app.toasts} />

      <main className="max-w-md mx-auto px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+6.5rem)]">
        {IS_PREVIEW && (
          <div className="no-print mb-2 rounded-2xl bg-sun-soft text-ink-2 text-xs font-bold px-3 py-2 text-center">
            Önizleme · örnek verilerle çalışır, girdikleriniz bu tarayıcıda kalır. Girişte her bilgi kabul edilir.
          </div>
        )}
        {tab === 'today' && <TodayScreen app={app} onOpenDay={setDay} onGoMakeup={() => go('makeup')} onGoPayments={() => go('payments')} />}
        {tab === 'calendar' && <CalendarScreen app={app} onOpenDay={setDay} />}
        {tab === 'makeup' && <MakeupScreen app={app} requireLogin={requireLogin} />}
        {tab === 'payments' && <PaymentsScreen app={app} requireLogin={requireLogin} />}
        {tab === 'settings' && (
          <SettingsScreen app={app} theme={theme} onTheme={setTheme} requireLogin={requireLogin} onShowInstall={() => setInstallOpen(true)} />
        )}
      </main>

      {/* Alt sekme çubuğu */}
      <nav
        aria-label="Ana menü"
        className="no-print fixed bottom-0 inset-x-0 z-40 bg-card/90 backdrop-blur-xl border-t border-line pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-md mx-auto grid grid-cols-5">
          {tabs.map(({ key, label, icon: Icon, badge }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => go(key)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-16 flex flex-col items-center justify-center gap-1 text-[11px] font-extrabold transition active:scale-90 ${
                  active ? 'text-primary' : 'text-muted'
                }`}
              >
                <span className={`h-8 w-12 rounded-full flex items-center justify-center transition ${active ? 'bg-primary-soft' : ''}`}>
                  <Icon className="w-[22px] h-[22px]" strokeWidth={active ? 2.5 : 2} />
                </span>
                {label}
                {!!badge && (
                  <span className="absolute top-1.5 left-1/2 ml-2 min-w-5 h-5 px-1 rounded-full bg-lilac text-white text-[11px] font-black flex items-center justify-center ring-2 ring-card">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <DaySheet dateStr={day} app={app} onClose={() => setDay(null)} onRequireLogin={(r) => requireLogin(r)} />

      <LoginSheet
        open={!!login}
        reason={login?.reason}
        onClose={() => setLogin(null)}
        onLogin={async (u, p) => {
          await app.login(u, p);
          const then = login?.then;
          setLogin(null);
          then?.();
        }}
      />

      <Sheet open={installOpen} onClose={() => setInstallOpen(false)} title="Ana ekrana ekle" subtitle="ReHa Takip telefonunuzda uygulama gibi açılsın">
        <div className="space-y-4 pb-2">
          {installEvt ? (
            <Button
              block
              size="lg"
              icon={<Download className="w-5 h-5" />}
              onClick={async () => {
                installEvt.prompt();
                await installEvt.userChoice.catch(() => null);
                setInstallEvt(null);
                setInstallOpen(false);
              }}
            >
              Şimdi yükle
            </Button>
          ) : (
            <>
              <div className="bg-card rounded-3xl shadow-card p-4">
                <p className="font-extrabold mb-2 flex items-center gap-2">
                  <Share className="w-4 h-4" /> iPhone (Safari)
                </p>
                <ol className="text-sm text-ink-2 list-decimal pl-5 space-y-1">
                  <li>Alttaki <b>Paylaş</b> düğmesine dokunun.</li>
                  <li><b>Ana Ekrana Ekle</b>’yi seçin.</li>
                  <li>Sağ üstte <b>Ekle</b>’ye dokunun.</li>
                </ol>
              </div>
              <div className="bg-card rounded-3xl shadow-card p-4">
                <p className="font-extrabold mb-2">Android (Chrome)</p>
                <ol className="text-sm text-ink-2 list-decimal pl-5 space-y-1">
                  <li>Sağ üstteki <b>⋮</b> menüsüne dokunun.</li>
                  <li><b>Uygulamayı yükle</b> ya da <b>Ana ekrana ekle</b>’yi seçin.</li>
                </ol>
              </div>
            </>
          )}
        </div>
      </Sheet>
    </div>
  );
}
