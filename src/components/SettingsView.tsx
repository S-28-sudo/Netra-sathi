import React, { useState } from 'react';
import { Trash2, Plus, AlertTriangle, Check, Sun, Moon, Globe, Type, Users } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { AppSettings, LanguageCode, TextScale, TrustedContact } from '../lib/types';
import { canAddTrustedContact, validatePhoneNumber } from '../lib/scanRules';
import { getSpeechSupport } from '../lib/deviceBridge';

interface SettingsViewProps {
  t: AppStrings;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  contacts: TrustedContact[];
  onAddContact: (contact: TrustedContact) => void;
  onDeleteContact: (id: string) => void;
  onSpeak: (text: string) => void;
}

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'or', label: 'ଓଡ଼ିଆ (Odia)' },
];

export function SettingsView({
  t,
  settings,
  onUpdateSettings,
  contacts,
  onAddContact,
  onDeleteContact,
  onSpeak,
}: SettingsViewProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('Family');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactStatus, setContactStatus] = useState<string>('');

  const speechSupport = getSpeechSupport(settings.language);

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactStatus('');
    const trimmedName = name.trim();
    if (!trimmedName) {
      setContactError('Please enter a contact name.');
      return;
    }
    const check = canAddTrustedContact(contacts, phone);
    if (!check.ok) {
      if (check.error === 'limit') {
        setContactError('Maximum of 3 trusted contacts allowed.');
      } else if (check.error === 'duplicate') {
        setContactError('This phone number is already in your trusted contacts.');
      } else {
        setContactError('Enter a valid phone number containing 7 to 15 digits.');
      }
      return;
    }
    const normalized = validatePhoneNumber(phone).normalized;
    onAddContact({
      id: `contact-${Date.now()}`,
      name: trimmedName,
      phone: normalized,
      relation: relation.trim() || 'Trusted person',
    });
    setName('');
    setPhone('');
    setContactStatus(`Added trusted contact "${trimmedName}".`);
    if (settings.autoSpeak) onSpeak(`Added trusted contact ${trimmedName}`);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 tabIndex={-1} className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[var(--color-ink)]">
          {t.settingsHeading}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
          All settings, contacts, notes, and reminders are stored privately on this device.
        </p>
      </div>

      {/* Display theme */}
      <section aria-labelledby="theme-heading" className="border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] rounded-2xl p-6 space-y-4">
        <h2 id="theme-heading" className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
          {settings.highContrast ? (
            <Moon className="w-6 h-6 shrink-0" aria-hidden="true" />
          ) : (
            <Sun className="w-6 h-6 shrink-0" aria-hidden="true" />
          )}
          <span>Display theme</span>
        </h2>
        <div role="group" aria-labelledby="theme-heading" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            aria-pressed={settings.highContrast}
            onClick={() => onUpdateSettings({ ...settings, highContrast: true })}
            className={`ns-btn w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              settings.highContrast
                ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
                : 'ns-btn-secondary bg-[var(--color-canvas)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
            }`}
          >
            {settings.highContrast && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
            <Moon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Dark (default)</span>
          </button>

          <button
            type="button"
            aria-pressed={!settings.highContrast}
            onClick={() => onUpdateSettings({ ...settings, highContrast: false })}
            className={`ns-btn w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              !settings.highContrast
                ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
                : 'ns-btn-secondary bg-[var(--color-canvas)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
            }`}
          >
            {!settings.highContrast && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
            <Sun className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Light</span>
          </button>
        </div>
      </section>

      {/* Language & Text size */}
      <section aria-labelledby="language-heading" className="border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] rounded-2xl p-6 space-y-6">
        <div className="space-y-3">
          <h2 id="language-heading" className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
            <Globe className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span>{t.languageLabel}</span>
          </h2>
          <div role="group" aria-labelledby="language-heading" className="grid grid-cols-1 gap-4">
            {LANGUAGES.map((lang) => {
              const active = settings.language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ ...settings, language: lang.code })}
                  className={`ns-btn w-full min-h-[56px] px-4 py-2 rounded-[0.8rem] text-base font-bold border-2 flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
                      : 'ns-btn-secondary bg-[var(--color-canvas)] text-[var(--color-ink)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] hover:bg-[var(--color-surface-muted)]'
                  }`}
                >
                  {active && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
                  <span>{lang.label}</span>
                </button>
              );
            })}
          </div>
          {settings.language === 'or' && !speechSupport.hasMatchingVoice && (
            <div role="status" className="rounded-xl bg-[var(--color-ochre-soft)] border-2 border-[var(--color-ochre)] p-4 flex items-start gap-3 text-base text-[var(--color-ink)]">
              <AlertTriangle className="w-5 h-5 text-[var(--color-ochre)] shrink-0 mt-1" aria-hidden="true" />
              <span>Notice: {t.odiaVoiceWarning}</span>
            </div>
          )}
        </div>

        <div className="border-t-2 border-[var(--color-hairline-subtle)] pt-5 space-y-3">
          <h2 id="text-size-heading" className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
            <Type className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span>{t.textSizeLabel}</span>
          </h2>
          <div role="group" aria-labelledby="text-size-heading" className="grid grid-cols-1 gap-4">
            {([
              { value: 'normal', label: `${t.textNormal} — 20px` },
              { value: 'large', label: `${t.textLarge} — 22px` },
              { value: 'xlarge', label: `${t.textXLarge} — 25px` },
            ] as Array<{ value: TextScale; label: string }>).map((opt) => {
              const active = settings.textScale === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ ...settings, textScale: opt.value })}
                  className={`ns-btn w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] text-base font-bold border-2 flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
                      : 'ns-btn-secondary bg-[var(--color-canvas)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
                  }`}
                >
                  {active && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t-2 border-[var(--color-hairline-subtle)] pt-5 space-y-5">
          <label htmlFor="setting-demo-mode" className="flex items-start justify-between gap-4 min-h-[56px] cursor-pointer">
            <div className="space-y-1">
              <span className="block text-base font-bold text-[var(--color-ink)]">
                {t.safetyModeLabel}
              </span>
              <span className="block text-base text-[var(--color-ink-muted)]">
                {t.safetyDemoDesc}
              </span>
            </div>
            <input
              id="setting-demo-mode"
              type="checkbox"
              checked={settings.demoMode}
              onChange={(e) => onUpdateSettings({ ...settings, demoMode: e.target.checked })}
              className="w-7 h-7 mt-1 accent-[var(--color-primary)] shrink-0 cursor-pointer"
            />
          </label>

          <label htmlFor="setting-auto-speak" className="flex items-start justify-between gap-4 min-h-[56px] pt-4 border-t border-[var(--color-hairline)] cursor-pointer">
            <div className="space-y-1">
              <span className="block text-base font-bold text-[var(--color-ink)]">
                Read results aloud automatically
              </span>
              <span className="block text-base text-[var(--color-ink-muted)]">
                Off by default so screen readers are never interrupted. Turn on if you prefer automatic speech after scans.
              </span>
            </div>
            <input
              id="setting-auto-speak"
              type="checkbox"
              checked={settings.autoSpeak}
              onChange={(e) => onUpdateSettings({ ...settings, autoSpeak: e.target.checked })}
              className="w-7 h-7 mt-1 accent-[var(--color-primary)] shrink-0 cursor-pointer"
            />
          </label>

          <div className="space-y-2 pt-4 border-t border-[var(--color-hairline)]">
            <div className="flex items-center justify-between text-base">
              <label htmlFor="speech-rate" className="font-bold text-[var(--color-ink)]">
                {t.speechRateLabel}
              </label>
              <span className="font-mono font-bold text-[var(--color-ink)] tabular-nums">
                {settings.speechRate.toFixed(2)}×
              </span>
            </div>
            <input
              id="speech-rate"
              type="range"
              min="0.65"
              max="1.35"
              step="0.05"
              value={settings.speechRate}
              onChange={(e) => onUpdateSettings({ ...settings, speechRate: Number(e.target.value) })}
              className="w-full h-11 accent-[var(--color-primary)] cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* Trusted contacts (up to 3) — single primary button (#FFD60A) */}
      <section aria-labelledby="contacts-heading" className="border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] rounded-2xl p-6 space-y-6">
        <div className="space-y-1">
          <h2 id="contacts-heading" className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
            <Users className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span>{t.trustedContactsHeading}</span>
          </h2>
          <p className="text-base text-[var(--color-ink-muted)] tabular-nums">
            {t.trustedContactsLimit} · {contacts.length} of 3 saved
          </p>
        </div>

        {contacts.length > 0 && (
          <ul className="space-y-3">
            {contacts.map((contact) => (
              <li key={contact.id} className="p-4 rounded-xl border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-lg font-bold text-[var(--color-ink)] break-words">
                    {contact.name}
                  </p>
                  <p className="text-base text-[var(--color-ink-muted)] tabular-nums">
                    {contact.relation} · <span className="font-mono">{contact.phone}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteContact(contact.id);
                    setContactStatus(`Removed trusted contact "${contact.name}".`);
                  }}
                  aria-label={`Remove contact '${contact.name}'`}
                  className="ns-btn min-h-[56px] px-4 rounded-[0.8rem] border-2 border-[var(--color-crimson)] text-[var(--color-ink)] hover:bg-[var(--color-crimson-soft)] font-bold text-base flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-5 h-5 text-[var(--color-crimson)]" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleAddContact} className="space-y-4 pt-4 border-t-2 border-[var(--color-hairline)]">
          <div className="space-y-2">
            <label htmlFor="contact-name" className="block text-base font-bold text-[var(--color-ink)]">
              {t.contactNameLabel}
            </label>
            <input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={contacts.length >= 3}
              placeholder="e.g. Asha Devi"
              className="w-full min-h-[56px] px-4 rounded-lg border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base disabled:opacity-60"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="contact-phone" className="block text-base font-bold text-[var(--color-ink)]">
              {t.contactPhoneLabel}
            </label>
            <input
              id="contact-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={contacts.length >= 3}
              placeholder="9876543210"
              className="w-full min-h-[56px] px-4 rounded-lg border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base font-mono tabular-nums disabled:opacity-60"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="contact-relation" className="block text-base font-bold text-[var(--color-ink)]">
              {t.contactRelationLabel}
            </label>
            <input
              id="contact-relation"
              type="text"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              disabled={contacts.length >= 3}
              placeholder="Family, neighbor, or health worker"
              className="w-full min-h-[56px] px-4 rounded-lg border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base disabled:opacity-60"
            />
          </div>

          {contactError && (
            <div role="alert" className="rounded-lg border-2 border-[var(--color-crimson)] bg-[var(--color-crimson-soft)] p-3 flex items-start gap-2 text-base font-bold text-[var(--color-ink)]">
              <AlertTriangle className="w-5 h-5 text-[var(--color-crimson)] shrink-0 mt-1" aria-hidden="true" />
              <span>Error: {contactError}</span>
            </div>
          )}

          <div role="status" aria-live="polite" className={contactStatus ? 'p-3 rounded-lg border-2 border-[var(--color-focus)] bg-[var(--color-canvas)] text-base font-bold text-[var(--color-ink)]' : 'sr-only'}>
            {contactStatus}
          </div>

          <button
            type="submit"
            disabled={contacts.length >= 3}
            className="ns-btn ns-btn-primary w-full min-h-[60px] px-6 py-3 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] font-bold text-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <Plus className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span>{t.contactAddBtn}</span>
          </button>

          <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
            {t.contactPermissionNote}
          </p>
        </form>
      </section>
    </div>
  );
}
