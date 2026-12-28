import React from 'react';
import { BookOpen, Banknote, ShieldAlert, Mic } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { AppTab } from '../lib/types';

interface TopNavProps {
  activeTab: AppTab;
  onNavigate: (tab: AppTab) => void;
  t: AppStrings;
}

export function TopNav({ activeTab, onNavigate, t }: TopNavProps) {
  const navLinks: Array<{ tab: AppTab; label: string; icon: React.ReactNode }> = [
    { tab: 'read', label: t.navRead, icon: <BookOpen className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { tab: 'cash', label: t.navCash, icon: <Banknote className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { tab: 'emergency', label: t.navEmergency, icon: <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { tab: 'remember', label: t.navRemember, icon: <Mic className="w-5 h-5 shrink-0" aria-hidden="true" /> },
  ];

  return (
    <header className="border-b-2 border-[var(--color-hairline)] bg-[var(--color-canvas)]">
      <div className="ns-shell-pad w-full max-w-[720px] mx-auto px-5 py-3.5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-current={activeTab === 'home' ? 'page' : undefined}
            className={`min-h-[56px] px-2.5 py-2 -ml-2.5 rounded-xl font-display text-2xl font-bold tracking-tight text-[var(--color-ink)] hover:bg-[var(--color-surface)] cursor-pointer flex items-center gap-3 transition-colors ${
              activeTab === 'home' ? 'underline decoration-4 underline-offset-8 decoration-[var(--color-focus)]' : ''
            }`}
          >
            <svg
              width="34"
              height="34"
              viewBox="0 0 34 34"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="1"
                y="1"
                width="32"
                height="32"
                rx="9"
                fill="var(--color-primary)"
                stroke="var(--color-primary-border)"
                strokeWidth="2"
              />
              <path
                d="M7 17C9.6 12.2 13 10 17 10C21 10 24.4 12.2 27 17C24.4 21.8 21 24 17 24C13 24 9.6 21.8 7 17Z"
                stroke="var(--color-primary-ink)"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <circle cx="17" cy="17" r="3.4" fill="var(--color-primary-ink)" />
            </svg>
            <span>{t.brand}</span>
          </button>
        </div>

        {/* Strictly 4 navigation links in a clean 2x2 grid — full labels never truncate */}
        <nav aria-label="Primary" className="grid grid-cols-2 gap-4">
          {navLinks.map(({ tab, label, icon }) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onNavigate(tab)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[56px] px-3 py-2.5 rounded-[0.8rem] text-base font-bold border-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center transition-colors cursor-pointer ${
                  isActive
                    ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4 shadow-[inset_0_-3px_0_0_var(--color-focus)]'
                    : 'ns-btn-secondary bg-[var(--color-surface)] border-[var(--color-hairline)] text-[var(--color-ink)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)]'
                }`}
              >
                {icon}
                <span className="break-words min-w-0">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
