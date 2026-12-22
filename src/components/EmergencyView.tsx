import React, { useState } from 'react';
import { ShieldAlert, Phone, MessageSquare, MapPin, CheckCircle2, AlertTriangle, Settings } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { EmergencyRecipientStatus, GeoCoords, TrustedContact } from '../lib/types';
import { buildSmsHref, buildTelHref, dispatchEmergencyAlert } from '../lib/deviceBridge';

interface EmergencyViewProps {
  t: AppStrings;
  demoMode: boolean;
  contacts: TrustedContact[];
  onOpenSettings: () => void;
  onSpeak: (text: string) => void;
}

export function EmergencyView({
  t,
  demoMode,
  contacts,
  onOpenSettings,
  onSpeak,
}: EmergencyViewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [statuses, setStatuses] = useState<EmergencyRecipientStatus[]>([]);
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [smsBody, setSmsBody] = useState<string>('');

  const runAlert = async () => {
    setConfirmOpen(false);
    setDispatching(true);
    try {
      const outcome = await dispatchEmergencyAlert(contacts, demoMode);
      setCoords(outcome.coords);
      setStatuses(outcome.results);
      setSmsBody(outcome.smsBody);

      const summary = demoMode
        ? `Simulated emergency alert completed for ${outcome.results.length} trusted contact${outcome.results.length === 1 ? '' : 's'}. No real SMS or phone call was sent.`
        : `Emergency alert prepared for ${outcome.results.length} trusted contact${outcome.results.length === 1 ? '' : 's'}.`;
      onSpeak(summary);
    } finally {
      setDispatching(false);
    }
  };

  const handlePrimaryClick = () => {
    if (contacts.length === 0) {
      onSpeak(t.emergencyNoContacts);
      return;
    }
    if (demoMode) {
      void runAlert();
    } else {
      setConfirmOpen(true);
    }
  };

  const firstContact = contacts[0] || null;
  const allPhones = contacts.map((c) => c.phone);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-sm font-semibold text-[var(--color-ink-muted)] flex items-center gap-2">
          <span className={demoMode ? 'text-[var(--color-banyan)]' : 'text-[var(--color-crimson)]'}>
            {demoMode ? t.demoModeOn : t.demoModeOff}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{contacts.length}/3 {t.trustedContactsHeading.toLowerCase()}</span>
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
          {t.emergencyHeading}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] max-w-[65ch]">
          {t.emergencySub}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            {contacts.length === 0 ? (
              <div className="rounded-2xl bg-[var(--color-ochre-soft)] border border-[var(--color-ochre)]/30 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-[var(--color-ochre)] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-base leading-relaxed text-[var(--color-ink)]">
                    {t.emergencyNoContacts}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--color-ink)] text-[var(--color-canvas)] hover:bg-[var(--color-banyan)] hover:text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.emergencyManageContacts}</span>
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handlePrimaryClick}
                  disabled={dispatching}
                  className={`w-full min-h-[92px] px-6 py-5 rounded-3xl text-white font-display text-2xl font-bold flex items-center justify-center gap-3.5 transition-colors cursor-pointer disabled:opacity-60 ${
                    demoMode
                      ? 'bg-[var(--color-banyan)] hover:bg-[var(--color-banyan-hover)]'
                      : 'bg-[var(--color-crimson)] hover:bg-[var(--color-crimson-hover)]'
                  }`}
                >
                  <ShieldAlert className="w-7 h-7 shrink-0" aria-hidden="true" />
                  <span>{dispatching ? 'Preparing alert…' : demoMode ? t.emergencyDemoBtn : t.emergencyLiveBtn}</span>
                </button>
                <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
                  {demoMode
                    ? 'Safe practice mode is active. Pressing the button above only previews recipient status below.'
                    : 'Live mode asks for confirmation before checking GPS location and preparing SMS messages.'}
                </p>
              </>
            )}

            {!demoMode && contacts.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {firstContact && (
                  <a
                    href={buildTelHref(firstContact.phone)}
                    className="min-h-[52px] px-4 py-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.emergencyCallFirst}</span>
                  </a>
                )}
                {smsBody && (
                  <a
                    href={buildSmsHref(allPhones, smsBody)}
                    className="min-h-[52px] px-4 py-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.emergencyOpenSms}</span>
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--color-hairline)] pt-4 space-y-2 text-sm text-[var(--color-ink-muted)]">
            <p>{t.emergencyShortcutTip}</p>
            <p>Demo mode never requests GPS location, opens SMS, or launches the dialer.</p>
          </div>
        </div>

        {/* Right: Recipient list & dispatch status */}
        <div className="lg:col-span-6 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              {t.emergencyStatusTitle}
            </h2>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-sm font-semibold text-[var(--color-banyan)] hover:underline cursor-pointer min-h-[44px] flex items-center"
            >
              Edit contacts
            </button>
          </div>

          {coords && (
            <div className="flex items-center gap-2 text-sm text-[var(--color-ink-muted)] font-mono tabular-nums pb-3 border-b border-[var(--color-hairline)]">
              <MapPin className="w-4 h-4 text-[var(--color-banyan)] shrink-0" aria-hidden="true" />
              <span>
                {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
              </span>
            </div>
          )}

          {contacts.length === 0 ? (
            <p className="text-base text-[var(--color-ink-muted)] py-6">
              Add trusted family members or neighbors in Settings to configure emergency alerts.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-hairline)]">
              {contacts.map((contact) => {
                const status = statuses.find((s) => s.contactId === contact.id);
                return (
                  <li key={contact.id} className="py-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-base font-semibold text-[var(--color-ink)]">
                          {contact.name}
                        </p>
                        <p className="text-sm text-[var(--color-ink-muted)] tabular-nums">
                          {contact.relation} · <span className="font-mono">{contact.phone}</span>
                        </p>
                      </div>
                      {status && (
                        <span
                          className={`text-sm font-semibold flex items-center gap-1.5 shrink-0 ${
                            status.status === 'failed'
                              ? 'text-[var(--color-crimson)]'
                              : status.status === 'simulated'
                                ? 'text-[var(--color-banyan)]'
                                : 'text-[var(--color-ochre)]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            {status.status === 'simulated'
                              ? 'Simulated'
                              : status.status === 'sent'
                                ? 'Sent'
                                : status.status === 'prepared'
                                  ? 'Prepared'
                                  : 'Failed'}
                          </span>
                        </span>
                      )}
                    </div>
                    {status && (
                      <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
                        {status.detail}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {smsBody && (
            <div className="pt-4 border-t border-[var(--color-hairline)] space-y-1.5">
              <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Message preview</p>
              <p className="text-sm leading-relaxed text-[var(--color-ink)] bg-[var(--color-surface-muted)] rounded-2xl p-4">
                {smsBody}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Live confirmation dialog */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-emergency-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5">
            <h2 id="confirm-emergency-title" className="font-display text-2xl font-bold text-[var(--color-crimson)]">
              {t.emergencyConfirmTitle}
            </h2>
            <p className="text-base leading-relaxed text-[var(--color-ink)]">
              {t.emergencyConfirmBody}
            </p>
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--color-hairline)] text-[var(--color-ink)] font-semibold text-sm cursor-pointer"
              >
                {t.emergencyCancel}
              </button>
              <button
                type="button"
                onClick={() => void runAlert()}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--color-crimson)] text-white hover:bg-[var(--color-crimson-hover)] font-semibold text-sm cursor-pointer"
              >
                {t.emergencyConfirmSend}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
