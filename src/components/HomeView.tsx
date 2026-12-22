import React from 'react';
import { BookOpen, Banknote, ShieldAlert, Mic, Volume2, Square, ArrowRight } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { AppSettings, AppTab, LanguageCode } from '../lib/types';

interface HomeViewProps {
  t: AppStrings;
  settings: AppSettings;
  onNavigate: (tab: AppTab) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  isListening: boolean;
  voiceSupported: boolean;
  onStartVoiceCommand: () => void;
  onStopVoiceCommand: () => void;
  onStopSpeech: () => void;
  lastSpokenFeedback: string;
  contactCount: number;
  reminderCount: number;
  noteCount: number;
}

const LANGUAGES: Array<{ code: LanguageCode; native: string }> = [
  { code: 'en', native: 'English' },
  { code: 'hi', native: 'हिन्दी' },
  { code: 'or', native: 'ଓଡ଼ିଆ' },
];

export function HomeView({
  t,
  settings,
  onNavigate,
  onChangeLanguage,
  isListening,
  voiceSupported,
  onStartVoiceCommand,
  onStopVoiceCommand,
  onStopSpeech,
  lastSpokenFeedback,
  contactCount,
  reminderCount,
  noteCount,
}: HomeViewProps) {
  return (
    <div className="space-y-6">
      {/* Hero section with clear single dominant action */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <p className="text-sm font-medium text-[var(--color-ink-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{t.tagline}</span>
              <span aria-hidden="true">·</span>
              <span className={settings.demoMode ? 'text-[var(--color-banyan)] font-semibold' : 'text-[var(--color-crimson)] font-semibold'}>
                {settings.demoMode ? t.demoModeOn : t.demoModeOff}
              </span>
            </p>
            <h1 className="font-display text-[clamp(2rem,3.6vw,3.1rem)] leading-[1.08] font-bold tracking-tight text-[var(--color-ink)] text-balance max-w-2xl">
              {t.homeIntro}
            </h1>
            <p className="text-base leading-relaxed text-[var(--color-ink-muted)] max-w-[60ch]">
              {t.homeSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={isListening ? onStopVoiceCommand : onStartVoiceCommand}
              disabled={!voiceSupported}
              className={`min-h-[50px] px-6 py-2.5 rounded-2xl text-base font-semibold flex items-center gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                isListening
                  ? 'bg-[var(--color-crimson)] text-white'
                  : 'bg-[var(--color-banyan)] text-white hover:bg-[var(--color-banyan-hover)]'
              }`}
            >
              {isListening ? (
                <Square className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              <span className="whitespace-nowrap">
                {isListening ? t.voiceListening : t.voiceCommandBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={onStopSpeech}
              className="min-h-[50px] px-5 py-2.5 rounded-2xl text-base font-semibold border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{t.stopSpeaking}</span>
            </button>
          </div>

          <p className="text-sm text-[var(--color-ink-muted)]">
            {voiceSupported ? t.voiceHint : t.voiceUnavailable}
          </p>
        </div>

        {/* Right summary panel: Language switcher & live feedback */}
        <div className="lg:col-span-5 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
              {t.languageLabel}
            </h2>
            <div className="grid grid-cols-3 gap-2 p-1.5 bg-[var(--color-surface-muted)] rounded-2xl" role="group" aria-label={t.languageLabel}>
              {LANGUAGES.map((lang) => {
                const active = settings.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => onChangeLanguage(lang.code)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--color-surface)] text-[var(--color-banyan)] shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {lang.native}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[var(--color-hairline)] pt-4 space-y-1.5">
            <p className="text-sm font-semibold text-[var(--color-ink)]">
              {t.readingProgress}
            </p>
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] min-h-[2.5rem]" aria-live="polite">
              {lastSpokenFeedback || 'Ready — scanned text, note values, and alerts are spoken here.'}
            </p>
          </div>

          <div className="border-t border-[var(--color-hairline)] pt-3.5 flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--color-ink-muted)] tabular-nums">
            <span>{t.trustedContactsHeading}: <strong className="text-[var(--color-ink)]">{contactCount}/3</strong></span>
            <span aria-hidden="true">·</span>
            <span>{t.remindersTab}: <strong className="text-[var(--color-ink)]">{reminderCount}</strong></span>
            <span aria-hidden="true">·</span>
            <span>{t.voiceNotesTab}: <strong className="text-[var(--color-ink)]">{noteCount}</strong></span>
          </div>
        </div>
      </section>

      {/* Four core Netra Saathi modules — large high-contrast tactile tiles */}
      <section aria-label="Assistive tools" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('read')}
          className="group text-left bg-[var(--color-surface)] border border-[var(--color-hairline)] hover:border-[var(--color-banyan)] rounded-3xl p-5 sm:p-6 flex flex-col justify-between min-h-[148px] transition-colors cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[var(--color-banyan-soft)] text-[var(--color-banyan)] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </div>
            <ArrowRight className="w-5 h-5 text-[var(--color-ink-muted)] group-hover:text-[var(--color-banyan)] transition-colors shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-1">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              01. {t.readTitle}
            </h2>
            <p className="text-sm sm:text-base text-[var(--color-ink-muted)] leading-relaxed">
              {t.readDesc}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cash')}
          className="group text-left bg-[var(--color-surface)] border border-[var(--color-hairline)] hover:border-[var(--color-banyan)] rounded-3xl p-5 sm:p-6 flex flex-col justify-between min-h-[148px] transition-colors cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[var(--color-ochre-soft)] text-[var(--color-ochre)] flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" aria-hidden="true" />
            </div>
            <ArrowRight className="w-5 h-5 text-[var(--color-ink-muted)] group-hover:text-[var(--color-banyan)] transition-colors shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-1">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              02. {t.cashTitle}
            </h2>
            <p className="text-sm sm:text-base text-[var(--color-ink-muted)] leading-relaxed">
              {t.cashDesc}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('emergency')}
          className="group text-left bg-[var(--color-crimson-soft)] border border-[var(--color-crimson)]/40 hover:border-[var(--color-crimson)] rounded-3xl p-5 sm:p-6 flex flex-col justify-between min-h-[148px] transition-colors cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[var(--color-crimson)] text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <ArrowRight className="w-5 h-5 text-[var(--color-crimson)] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-1">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              03. {t.emergencyTitle}
            </h2>
            <p className="text-sm sm:text-base text-[var(--color-ink-muted)] leading-relaxed">
              {t.emergencyDesc}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('remember')}
          className="group text-left bg-[var(--color-surface)] border border-[var(--color-hairline)] hover:border-[var(--color-banyan)] rounded-3xl p-5 sm:p-6 flex flex-col justify-between min-h-[148px] transition-colors cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[var(--color-banyan-soft)] text-[var(--color-banyan)] flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" aria-hidden="true" />
            </div>
            <ArrowRight className="w-5 h-5 text-[var(--color-ink-muted)] group-hover:text-[var(--color-banyan)] transition-colors shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-1">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              04. {t.rememberTitle}
            </h2>
            <p className="text-sm sm:text-base text-[var(--color-ink-muted)] leading-relaxed">
              {t.rememberDesc}
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
