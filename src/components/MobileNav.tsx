import React from 'react';
import { Calendar as CalendarIcon, Calculator, PieChart, Settings, Lock, LogOut, Moon, Sun } from 'lucide-react';
import { AppLogo } from './AppLogo';

// Telefon görünümü: üstte ince uygulama çubuğu, altta sekme çubuğu.
// Bilgisayar görünümünde (md ve üzeri) gizlenir; orada mevcut Header kullanılır.

interface MobileTopBarProps {
  childName: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isParentAuthenticated: boolean;
  onParentLogout: () => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  childName,
  darkMode,
  onToggleDarkMode,
  isParentAuthenticated,
  onParentLogout,
}) => (
  <header className="md:hidden sticky top-0 z-40 -mx-3 mb-3 px-3 pb-2.5 pt-[calc(env(safe-area-inset-top)+0.625rem)] bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
    <div className="flex items-center gap-2.5">
      <AppLogo size="sm" variant="badge" />
      <div className="min-w-0 flex-1">
        <h1 className="text-base font-black tracking-tight text-slate-900 dark:text-white leading-tight truncate">ReHa Takip</h1>
        {childName && (
          <p className="text-[11px] font-bold text-blue-700 dark:text-blue-300 leading-tight truncate">{childName}</p>
        )}
      </div>
      {isParentAuthenticated && (
        <button
          type="button"
          onClick={onParentLogout}
          className="h-10 px-3 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
          aria-label="Ebeveyn oturumunu kilitle"
        >
          <LogOut className="w-4 h-4" />
          <span>Kilitle</span>
        </button>
      )}
      <button
        type="button"
        onClick={onToggleDarkMode}
        className="h-10 w-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center active:scale-95 transition"
        aria-label={darkMode ? 'Açık moda geç' : 'Koyu moda geç'}
      >
        {darkMode ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5 text-slate-600" />}
      </button>
    </div>
  </header>
);

interface MobileTabBarProps {
  activeTab: 'calendar' | 'reports';
  isParentAuthenticated: boolean;
  onSelectCalendar: () => void;
  onSelectReports: () => void;
  onOpenStats: () => void;
  onOpenSettings: () => void;
  onOpenParentLogin: () => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeTab,
  isParentAuthenticated,
  onSelectCalendar,
  onSelectReports,
  onOpenStats,
  onOpenSettings,
  onOpenParentLogin,
}) => {
  const items = [
    { key: 'calendar', label: 'Takvim', icon: CalendarIcon, active: activeTab === 'calendar', onClick: onSelectCalendar },
    { key: 'stats', label: 'İstatistik', icon: PieChart, active: false, onClick: onOpenStats },
    {
      key: 'reports',
      label: 'Raporlar',
      icon: Calculator,
      active: activeTab === 'reports',
      onClick: onSelectReports,
      locked: !isParentAuthenticated,
    },
    isParentAuthenticated
      ? { key: 'settings', label: 'Ayarlar', icon: Settings, active: false, onClick: onOpenSettings }
      : { key: 'login', label: 'Giriş', icon: Lock, active: false, onClick: onOpenParentLogin },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] print:hidden"
      aria-label="Ana menü"
    >
      <div className="grid grid-cols-4 max-w-md mx-auto">
        {items.map(({ key, label, icon: Icon, active, onClick, locked }: any) => (
          <button
            key={key}
            type="button"
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] font-bold transition active:scale-95 ${
              active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span
              className={`flex items-center justify-center h-8 w-14 rounded-full transition ${
                active ? 'bg-blue-100 dark:bg-blue-950/80' : ''
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
            </span>
            <span className="flex items-center gap-0.5">
              {label}
              {locked && <Lock className="w-2.5 h-2.5 opacity-70" />}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
};
