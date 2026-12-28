import { BookOpen, Banknote, ShieldAlert, Mic, Volume2, Square, ArrowRight, Check, Globe } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { AppSettings, AppTab, LanguageCode } from '../lib/types';
import { AudioWaveform } from './AudioWaveform';

interface HomeViewProps {
  t: AppStrings;
  settings: AppSettings;
  onNavigate: (tab: AppTab) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  isListening: boolean;
  interimTranscript?: string;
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
  interimTranscript = '',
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
    <div className="space-y-8">
      <div className="space-y-2.5">
        <h1 tabIndex={-1} className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[var(--color-ink)]">
          {t.homeIntro}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
          {t.homeSubtitle}
        </p>
      </div>

      {/* Main tasks: one large tactile button per task, stacked vertically. One primary action. */}
      <section aria-label="Main tasks" className="space-y-4">
        <button
          type="button"
          onClick={() => onNavigate('read')}
          className="ns-btn-home-main ns-btn-primary group w-full min-h-[88px] p-5 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] text-left flex items-center justify-between gap-4 cursor-pointer transition-colors"
        >
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <span className="w-12 h-12 rounded-xl bg-white/15 border-2 border-white/35 dark:bg-black/10 dark:border-black/25 flex items-center justify-center shrink-0 mt-0.5">
              <BookOpen className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="space-y-1 min-w-0 flex-1">
              <span className="ns-btn-title block font-display text-xl font-bold leading-snug">
                1. {t.readTitle}
              </span>
              <span className="ns-btn-desc block text-base leading-snug">
                {t.readDesc}
              </span>
            </div>
          </div>
          <ArrowRight className="hidden sm:block w-6 h-6 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cash')}
          className="ns-btn-home-main ns-btn-secondary group w-full min-h-[88px] p-5 rounded-[0.8rem] bg-[var(--color-surface)] text-[var(--color-ink)] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)] text-left flex items-center justify-between gap-4 cursor-pointer transition-colors"
        >
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <span className="w-12 h-12 rounded-xl bg-[var(--color-surface-muted)] border-2 border-[var(--color-hairline)] flex items-center justify-center shrink-0 mt-0.5">
              <Banknote className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="space-y-1 min-w-0 flex-1">
              <span className="ns-btn-title block font-display text-xl font-bold leading-snug">
                2. {t.cashTitle}
              </span>
              <span className="ns-btn-desc block text-base text-[var(--color-ink-muted)] leading-snug">
                {t.cashDesc}
              </span>
            </div>
          </div>
          <ArrowRight className="hidden sm:block w-6 h-6 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('remember')}
          className="ns-btn ns-btn-secondary group w-full min-h-[88px] p-5 rounded-[0.8rem] bg-[var(--color-surface)] text-[var(--color-ink)] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)] text-left flex items-center justify-between gap-4 cursor-pointer transition-colors"
        >
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <span className="w-12 h-12 rounded-xl bg-[var(--color-surface-muted)] border-2 border-[var(--color-hairline)] flex items-center justify-center shrink-0 mt-0.5">
              <Mic className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="space-y-1 min-w-0 flex-1">
              <span className="ns-btn-title block font-display text-xl font-bold leading-snug">
                3. {t.rememberTitle}
              </span>
              <span className="ns-btn-desc block text-base text-[var(--color-ink-muted)] leading-snug">
                {t.rememberDesc}
              </span>
            </div>
          </div>
          <ArrowRight className="hidden sm:block w-6 h-6 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('emergency')}
          className="ns-btn group w-full min-h-[88px] p-5 rounded-[0.8rem] bg-[var(--color-surface)] text-[var(--color-ink)] border-2 border-[var(--color-crimson)] hover:bg-[var(--color-crimson-soft)] text-left flex items-center justify-between gap-4 cursor-pointer transition-colors"
        >
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <span className="w-12 h-12 rounded-xl bg-[var(--color-crimson-soft)] border-2 border-[var(--color-crimson)] flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-6 h-6 text-[var(--color-crimson)]" aria-hidden="true" />
            </span>
            <div className="space-y-1 min-w-0 flex-1">
              <span className="ns-btn-title block font-display text-xl font-bold leading-snug">
                4. {t.emergencyTitle} (Urgent)
              </span>
              <span className="ns-btn-desc block text-base text-[var(--color-ink-muted)] leading-snug">
                {t.emergencyDesc}
              </span>
            </div>
          </div>
          <ArrowRight className="hidden sm:block w-6 h-6 text-[var(--color-crimson)] shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </section>

      {/* Quick summary shortcuts — tappable tiles jumping straight to each area */}
      <section aria-label="Quick summary" className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="min-h-[68px] p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)] text-left transition-colors cursor-pointer"
        >
          <span className="block text-sm text-[var(--color-ink-muted)]">{t.trustedContactsHeading}</span>
          <span className="block font-bold text-xl text-[var(--color-ink)]">{contactCount} of 3</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('remember')}
          className="min-h-[68px] p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)] text-left transition-colors cursor-pointer"
        >
          <span className="block text-sm text-[var(--color-ink-muted)]">{t.remindersTab}</span>
          <span className="block font-bold text-xl text-[var(--color-ink)]">{reminderCount}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('remember')}
          className="min-h-[68px] p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)] text-left transition-colors cursor-pointer"
        >
          <span className="block text-sm text-[var(--color-ink-muted)]">{t.voiceNotesTab}</span>
          <span className="block font-bold text-xl text-[var(--color-ink)]">{noteCount}</span>
        </button>
      </section>

      {/* Optional voice controls (non-interfering with screen readers) */}
      <section aria-labelledby="voice-controls-heading" className="rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] p-5 space-y-4">
        <h2 id="voice-controls-heading" className="font-display text-xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
          <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Optional voice controls</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={isListening ? onStopVoiceCommand : onStartVoiceCommand}
            disabled={!voiceSupported}
            aria-pressed={isListening}
            className="ns-btn ns-btn-secondary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {isListening ? (
              <Square className="w-5 h-5 shrink-0" aria-hidden="true" />
            ) : (
              <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
            <span>{isListening ? 'Stop listening' : t.voiceCommandBtn}</span>
          </button>

          <button
            type="button"
            onClick={onStopSpeech}
            className="ns-btn ns-btn-secondary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{t.stopSpeaking}</span>
          </button>
        </div>

        <AudioWaveform
          active={isListening}
          alwaysShow
          onToggle={isListening ? onStopVoiceCommand : onStartVoiceCommand}
          disabled={!voiceSupported}
          showStyleToggle
          mode="command"
          label={t.voiceListening}
          idleLabel="Ready to listen"
          interimTranscript={interimTranscript}
        />

        <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
          {voiceSupported ? t.voiceHint : t.voiceUnavailable}
        </p>

        <div role="status" aria-live="polite" className="p-4 rounded-xl border-2 border-[var(--color-hairline-subtle)] bg-[var(--color-canvas)] text-base text-[var(--color-ink)] flex items-start gap-3">
          <Volume2 className="w-5 h-5 shrink-0 mt-1 text-[var(--color-ink-muted)]" aria-hidden="true" />
          <span>{lastSpokenFeedback || 'Ready. Scanned text, banknote values, and confirmations appear here.'}</span>
        </div>
      </section>

      {/* Language selector */}
      <section aria-labelledby="home-language-heading" className="rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] p-5 space-y-4">
        <h2 id="home-language-heading" className="font-display text-xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
          <Globe className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{t.languageLabel}</span>
        </h2>

        <div className="grid grid-cols-1 gap-4" role="group" aria-labelledby="home-language-heading">
          {LANGUAGES.map((lang) => {
            const active = settings.language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => onChangeLanguage(lang.code)}
                aria-pressed={active}
                className={`ns-btn w-full min-h-[56px] px-4 py-2 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4 shadow-[inset_0_-3px_0_0_var(--color-focus)]'
                    : 'ns-btn-secondary bg-[var(--color-canvas)] border-[var(--color-hairline)] text-[var(--color-ink)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)]'
                }`}
              >
                {active && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
                <span>{lang.native}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
