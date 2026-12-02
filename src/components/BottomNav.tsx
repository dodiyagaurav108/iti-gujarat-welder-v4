import React from 'react';
import { Award, ClipboardCheck, Home, Settings } from 'lucide-react';
import type { AppScreen } from '@/src/types/cbt';

interface BottomNavProps {
  screen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ screen, onNavigate }) => {
  const tabs: Array<{
    key: 'home' | 'mock' | 'history' | 'settings';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    target: AppScreen;
  }> = [
    { key: 'home', label: 'Home', icon: Home, target: { name: 'home' } },
    { key: 'mock', label: 'Mock Test', icon: ClipboardCheck, target: { name: 'mock' } },
    { key: 'history', label: 'Results', icon: Award, target: { name: 'history' } },
    { key: 'settings', label: 'Settings', icon: Settings, target: { name: 'settings' } },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0B192E]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
    >
      <div className="grid grid-cols-4 h-[58px]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = screen.name === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onNavigate(tab.target)}
              className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                active
                  ? 'text-orange-600 dark:text-orange-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] leading-tight mt-0.5 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
