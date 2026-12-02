import React, { useState } from 'react';
import { ArrowLeft, Download, Moon, Sun } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';
import type { AppScreen, ThemeMode } from '@/src/types/cbt';

interface TopHeaderProps {
  screen: AppScreen;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (screen: AppScreen) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  screen,
  theme,
  onToggleTheme,
  onNavigate,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const isHome = screen.name === 'home';

  return (
    <>
      <header className="sticky top-0 z-30 h-[52px] bg-[#0F294A] text-white border-b border-blue-900/60 dark:bg-[#0B192E] dark:border-slate-800 pt-safe">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand or Back + Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            {!isHome && (
              <button
                type="button"
                onClick={() => onNavigate({ name: 'home' })}
                aria-label="Back to Home"
                className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-lg text-white/90 hover:bg-white/10 active:bg-white/15 transition-colors shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className="text-left font-bold tracking-tight text-sm sm:text-base whitespace-nowrap truncate"
            >
              GUJARAT ITI WELDER
            </button>
          </div>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-blue-100/90">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                screen.name === 'home'
                  ? 'border-orange-500 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'mock' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                screen.name === 'mock'
                  ? 'border-orange-500 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Mock Test
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'custom' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                screen.name === 'custom'
                  ? 'border-orange-500 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Custom Exam
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'history' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                screen.name === 'history'
                  ? 'border-orange-500 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              My Results
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'settings' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                screen.name === 'settings'
                  ? 'border-orange-500 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Settings
            </button>
          </nav>

          {/* Zone 3: Theme / Install primary controls */}
          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/15 text-white transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-orange-300" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Install Offline App on iPhone / iPad
            </h3>
            <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
              <li>Tap the <strong>Share</strong> button in Safari toolbar.</li>
              <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
              <li>Launch anytime with zero internet connection.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0F294A] text-white font-semibold text-sm hover:bg-blue-900 transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
