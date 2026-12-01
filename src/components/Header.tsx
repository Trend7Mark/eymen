import React from 'react';
import { Calendar as CalendarIcon, Moon, Sun, Settings, Calculator, Lock, LogOut, PieChart } from 'lucide-react';
import { AppLogo } from './AppLogo';

interface HeaderProps {
  childName: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenSettings: () => void;
  activeTab: 'calendar' | 'reports';
  onTabChange: (tab: 'calendar' | 'reports') => void;
  isParentAuthenticated?: boolean;
  onParentLogout?: () => void;
  onOpenParentLogin?: () => void;
  onOpenStats?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  childName,
  darkMode,
  onToggleDarkMode,
  onOpenSettings,
  activeTab,
  onTabChange,
  isParentAuthenticated = false,
  onParentLogout,
  onOpenParentLogin,
  onOpenStats,
}) => {
  return (
    <header className="flex flex-col md:flex-row md:items-center justify-between pb-4 sm:pb-5 mb-5 sm:mb-6 border-b border-slate-200 dark:border-slate-800 gap-4 max-w-full overflow-hidden">
      {/* Title & Child Name */}
      <div className="flex items-center gap-3 min-w-0">
        <AppLogo size="md" variant="badge" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2 truncate">
              <span>ReHa Takip</span>
            </h1>
            {childName && (
              <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 text-xs font-bold border border-blue-200 dark:border-blue-800">
                {childName}
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
            Özel Eğitim & Çocuk Rehabilitasyon Seans Yönetimi
          </p>
        </div>
      </div>

      {/* Navigation Tabs & Controls */}
      <div className="flex items-center justify-between md:justify-end gap-2 sm:gap-2.5 shrink-0 flex-wrap">
        {/* Main Tab Switcher */}
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-2xs">
          <button
            type="button"
            onClick={() => onTabChange('calendar')}
            className={`flex items-center gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'calendar'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Seans Takvimi</span>
          </button>

          {isParentAuthenticated && (
            <button
              type="button"
              onClick={() => onTabChange('reports')}
              className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'reports'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Hesaplama & Raporlama</span>
            </button>
          )}
        </div>

        {/* Parent Mode Indicator / Quick Login-Logout Button */}
        {isParentAuthenticated ? (
          <button
            type="button"
            onClick={onParentLogout}
            className="flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition cursor-pointer shadow-2xs"
            title="Ebeveyn Yetkili Modundasınız. Tıklayarak Oturumu Kilitleyin"
          >
            <LogOut className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Kilitle</span>
          </button>
        ) : (
          onOpenParentLogin && (
            <button
              type="button"
              onClick={onOpenParentLogin}
              className="flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-blue-600 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
              title="Düzenleme, Ayarlar ve Hesaplama Yetkisi Almak İçin Şifre ile Giriş Yapın"
            >
              <Lock className="w-3.5 h-3.5 text-white" />
              <span>Ebeveyn Girişi</span>
            </button>
          )
        )}

        {/* Stats Button */}
        {onOpenStats && (
          <button
            type="button"
            onClick={onOpenStats}
            className="flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 text-xs sm:text-sm font-bold transition cursor-pointer shadow-2xs"
            title="Devamlılık ve Katılım İstatistiklerini Gör"
          >
            <PieChart className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="hidden xs:inline">İstatistikler</span>
          </button>
        )}

        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer shadow-2xs"
          title={darkMode ? 'Açık Moda Geç' : 'Koyu Moda Geç'}
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
        </button>

        {/* Settings Button (Only visible for authenticated parents) */}
        {isParentAuthenticated && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold transition cursor-pointer shadow-2xs"
          >
            <Settings className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span className="hidden xs:inline">Ayarlar</span>
          </button>
        )}
      </div>
    </header>
  );
};

