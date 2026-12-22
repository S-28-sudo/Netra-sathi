import React, { useState } from 'react';
import { Trash2, Plus, AlertTriangle } from 'lucide-react';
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

  const speechSupport = getSpeechSupport(settings.language);

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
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
    onSpeak(`Added trusted contact ${trimmedName}`);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
          {t.settingsHeading}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)]">
          All settings, contacts, notes, and reminders are stored privately on this device.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Language & Accessibility */}
        <div className="lg:col-span-6 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
              {t.languageLabel}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {LANGUAGES.map((lang) => {
                const active = settings.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ ...settings, language: lang.code })}
                    className={`min-h-[48px] px-3 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--color-banyan)] text-white border-[var(--color-banyan)]'
                        : 'bg-[var(--color-canvas)] text-[var(--color-ink)] border-[var(--color-hairline)] hover:bg-[var(--color-surface-muted)]'
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
            {settings.language === 'or' && !speechSupport.hasMatchingVoice && (
              <div className="rounded-2xl bg-[var(--color-ochre-soft)] border border-[var(--color-ochre)]/30 p-3.5 flex items-start gap-2.5 text-sm text-[var(--color-ink)]">
                <AlertTriangle className="w-4 h-4 text-[var(--color-ochre)] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.odiaVoiceWarning}</span>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--color-hairline)] pt-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
              {t.textSizeLabel}
            </h2>
            <div className="grid grid-cols-3 gap-2 p-1.5 bg-[var(--color-surface-muted)] rounded-2xl">
              {([
                { value: 'normal', label: t.textNormal },
                { value: 'large', label: t.textLarge },
                { value: 'xlarge', label: t.textXLarge },
              ] as Array<{ value: TextScale; label: string }>).map((opt) => {
                const active = settings.textScale === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ ...settings, textScale: opt.value })}
                    className={`min-h-[46px] px-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--color-surface)] text-[var(--color-banyan)] shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[var(--color-hairline)] pt-5 space-y-4">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div className="space-y-1">
                <span className="block text-base font-semibold text-[var(--color-ink)]">
                  {t.contrastLabel}
                </span>
                <span className="block text-sm text-[var(--color-ink-muted)]">
                  {t.contrastDesc}
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(e) => onUpdateSettings({ ...settings, highContrast: e.target.checked })}
                className="w-6 h-6 mt-1 accent-[var(--color-banyan)] shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-start justify-between gap-4 cursor-pointer pt-2 border-t border-[var(--color-hairline)]/60">
              <div className="space-y-1">
                <span className="block text-base font-semibold text-[var(--color-ink)]">
                  {t.safetyModeLabel}
                </span>
                <span className="block text-sm text-[var(--color-ink-muted)]">
                  {t.safetyDemoDesc}
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.demoMode}
                onChange={(e) => onUpdateSettings({ ...settings, demoMode: e.target.checked })}
                className="w-6 h-6 mt-1 accent-[var(--color-banyan)] shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-start justify-between gap-4 cursor-pointer pt-2 border-t border-[var(--color-hairline)]/60">
              <span className="block text-base font-semibold text-[var(--color-ink)]">
                {t.autoSpeakLabel}
              </span>
              <input
                type="checkbox"
                checked={settings.autoSpeak}
                onChange={(e) => onUpdateSettings({ ...settings, autoSpeak: e.target.checked })}
                className="w-6 h-6 accent-[var(--color-banyan)] shrink-0 cursor-pointer"
              />
            </label>

            <div className="space-y-2 pt-2 border-t border-[var(--color-hairline)]/60">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="speech-rate" className="font-semibold text-[var(--color-ink)]">
                  {t.speechRateLabel}
                </label>
                <span className="font-mono text-[var(--color-ink-muted)] tabular-nums">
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
                className="w-full accent-[var(--color-banyan)] cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Right: Trusted contacts (up to 3) */}
        <div className="lg:col-span-6 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              {t.trustedContactsHeading}
            </h2>
            <p className="text-sm text-[var(--color-ink-muted)] tabular-nums">
              {t.trustedContactsLimit} · {contacts.length}/3 saved
            </p>
          </div>

          {contacts.length > 0 && (
            <ul className="divide-y divide-[var(--color-hairline)]">
              {contacts.map((contact) => (
                <li key={contact.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-[var(--color-ink)] truncate">
                      {contact.name}
                    </p>
                    <p className="text-sm text-[var(--color-ink-muted)] tabular-nums">
                      {contact.relation} · <span className="font-mono">{contact.phone}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteContact(contact.id)}
                    aria-label={`Remove contact '${contact.name}'`}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--color-hairline)] text-[var(--color-crimson)] hover:bg-[var(--color-crimson-soft)] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddContact} className="space-y-4 pt-4 border-t border-[var(--color-hairline)]">
            <div className="space-y-1.5">
              <label htmlFor="contact-name" className="block text-sm font-semibold text-[var(--color-ink)]">
                {t.contactNameLabel}
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={contacts.length >= 3}
                placeholder="e.g. Asha Devi"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-phone" className="block text-sm font-semibold text-[var(--color-ink)]">
                {t.contactPhoneLabel}
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={contacts.length >= 3}
                placeholder="9876543210"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base font-mono tabular-nums disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-relation" className="block text-sm font-semibold text-[var(--color-ink)]">
                {t.contactRelationLabel}
              </label>
              <input
                id="contact-relation"
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                disabled={contacts.length >= 3}
                placeholder="Family, neighbor, or health worker"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base disabled:opacity-60"
              />
            </div>

            {contactError && (
              <p className="text-sm font-semibold text-[var(--color-crimson)]" role="alert">
                {contactError}
              </p>
            )}

            <button
              type="submit"
              disabled={contacts.length >= 3}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--color-banyan)] text-white hover:bg-[var(--color-banyan-hover)] font-semibold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t.contactAddBtn}</span>
            </button>

            <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
              {t.contactPermissionNote}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
