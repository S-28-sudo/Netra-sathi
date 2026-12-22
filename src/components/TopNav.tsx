import React from 'react';
import { BookOpen, Banknote, ShieldAlert, Mic, Settings, Home } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { AppTab } from '../lib/types';

interface TopNavProps {
  activeTab: AppTab;
  onNavigate: (tab: AppTab) => void;
  t: AppStrings;
}

export function TopNav({ activeTab, onNavigate, t }: TopNavProps) {
  const desktopLinks: Array<{ tab: AppTab; label: string }> = [
    { tab: 'read', label: t.navRead },
    { tab: 'cash', label: t.navCash },
    { tab: 'emergency', label: t.navEmergency },
    { tab: 'remember', label: t.navRemember },
  ];

  const mobileTabs: Array<{ tab: AppTab; label: string; icon: React.ReactNode }> = [
    { tab: 'home', label: t.navHome, icon: <Home className="w-5 h-5" aria-hidden="true" /> },
    { tab: 'read', label: t.navRead, icon: <BookOpen className="w-5 h-5" aria-hidden="true" /> },
    { tab: 'cash', label: t.navCash, icon: <Banknote className="w-5 h-5" aria-hidden="true" /> },
    { tab: 'emergency', label: t.navEmergency, icon: <ShieldAlert className="w-5 h-5" aria-hidden="true" /> },
    { tab: 'remember', label: t.navRemember, icon: <Mic className="w-5 h-5" aria-hidden="true" /> },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 bg-[var(--color-canvas)] border-b border-[var(--color-hairline)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-xl font-bold tracking-tight text-[#121614] dark:text-[#f4f7f5] whitespace-nowrap shrink-0 cursor-pointer hover:text-[var(--color-banyan)] min-h-[44px] flex items-center"
          >
            {t.brand}
          </button>

          {/* Zone 2: 4 concise single-line text navigation links */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            {desktopLinks.map(({ tab, label }) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onNavigate(tab)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`text-sm font-semibold whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors cursor-pointer min-h-[44px] ${
                    isActive
                      ? tab === 'emergency'
                        ? 'text-[var(--color-crimson)] border-[var(--color-crimson)]'
                        : 'text-[var(--color-banyan)] border-[var(--color-banyan)]'
                      : 'text-[var(--color-ink-muted)] border-transparent hover:text-[var(--color-ink)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[var(--color-banyan)] text-white'
                  : 'bg-[var(--color-ink)] text-[var(--color-canvas)] hover:bg-[var(--color-banyan)] hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.navSettings}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile fixed bottom thumb bar (<= 15% viewport height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--color-surface)]/95 backdrop-blur-md border-t border-[var(--color-hairline)] grid grid-cols-5"
      >
        {mobileTabs.map(({ tab, label, icon }) => {
          const isActive = activeTab === tab;
          const activeClass =
            tab === 'emergency'
              ? 'text-[var(--color-crimson)]'
              : 'text-[var(--color-banyan)]';
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onNavigate(tab)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors cursor-pointer ${
                isActive ? activeClass : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {icon}
              <span className="truncate max-w-full px-1">{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
