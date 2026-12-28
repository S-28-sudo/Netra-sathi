import { useEffect, useRef, useState } from 'react';
import { ShieldAlert, Phone, MessageSquare, MapPin, CheckCircle2, AlertTriangle, Settings, XCircle, Users } from 'lucide-react';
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
  const [statusMessage, setStatusMessage] = useState<string>('');

  const primaryBtnRef = useRef<HTMLButtonElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  // Keyboard Escape closes dialog and restores focus
  useEffect(() => {
    if (!confirmOpen) return;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmOpen(false);
        primaryBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOpen]);

  const runAlert = async () => {
    setConfirmOpen(false);
    setDispatching(true);
    setStatusMessage('Preparing emergency alert…');
    try {
      const outcome = await dispatchEmergencyAlert(contacts, demoMode);
      setCoords(outcome.coords);
      setStatuses(outcome.results);
      setSmsBody(outcome.smsBody);

      const summary = demoMode
        ? `Simulated emergency alert completed for ${outcome.results.length} trusted contact${outcome.results.length === 1 ? '' : 's'}. No real SMS or phone call was sent.`
        : `Emergency alert prepared for ${outcome.results.length} trusted contact${outcome.results.length === 1 ? '' : 's'}.`;
      setStatusMessage(summary);
      onSpeak(summary);
    } finally {
      setDispatching(false);
      primaryBtnRef.current?.focus();
    }
  };

  const handlePrimaryClick = () => {
    if (contacts.length === 0) {
      setStatusMessage(t.emergencyNoContacts);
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
      <div className="space-y-3">
        <p className="text-base font-bold text-[var(--color-ink-muted)] flex items-center gap-2 tabular-nums">
          <Users className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{contacts.length} of 3 trusted contacts</span>
        </p>
        <h1 tabIndex={-1} className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[var(--color-ink)]">
          {t.emergencyHeading}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
          {t.emergencySub}
        </p>
      </div>

      {/* Status live region */}
      <div role="status" aria-live="polite" className={dispatching || statusMessage ? 'block' : 'sr-only'}>
        {(dispatching || statusMessage) && (
          <div className="rounded-2xl border-2 border-[var(--color-focus)] bg-[var(--color-surface)] p-5 text-base font-bold text-[var(--color-ink)]">
            {dispatching ? 'Loading: Preparing alert…' : statusMessage}
          </div>
        )}
      </div>

      <section aria-label="Emergency action" className="space-y-4">
        {contacts.length === 0 ? (
          <div className="rounded-2xl border-2 border-[var(--color-ochre)] bg-[var(--color-ochre-soft)] p-6 space-y-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[var(--color-ochre)] shrink-0 mt-1" aria-hidden="true" />
              <p className="text-base leading-relaxed text-[var(--color-ink)]">
                <strong>Setup needed:</strong> {t.emergencyNoContacts}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="ns-btn ns-btn-primary w-full min-h-[60px] px-6 py-3 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] font-bold text-lg flex items-center justify-center gap-3 cursor-pointer transition-colors"
            >
              <Settings className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span>{t.emergencyManageContacts}</span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 space-y-4">
            <button
              ref={primaryBtnRef}
              type="button"
              onClick={handlePrimaryClick}
              disabled={dispatching}
              className="ns-btn-home-main ns-btn-primary w-full min-h-[84px] px-6 py-5 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] font-display text-2xl font-bold flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <ShieldAlert className="w-7 h-7 shrink-0" aria-hidden="true" />
              <span>{dispatching ? 'Preparing alert…' : demoMode ? t.emergencyDemoBtn : t.emergencyLiveBtn}</span>
            </button>

            <p className="text-base leading-relaxed text-[var(--color-ink-muted)]">
              {demoMode
                ? 'Pressing this button only simulates recipient status below. No GPS, SMS, or phone call is triggered.'
                : 'Live mode asks for confirmation before checking GPS location and preparing SMS messages.'}
            </p>
          </div>
        )}

        {!demoMode && contacts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {firstContact && (
              <a
                href={buildTelHref(firstContact.phone)}
                className="ns-btn ns-btn-secondary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{t.emergencyCallFirst}</span>
              </a>
            )}
            {smsBody && (
              <a
                href={buildSmsHref(allPhones, smsBody)}
                className="ns-btn ns-btn-secondary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquare className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{t.emergencyOpenSms}</span>
              </a>
            )}
          </div>
        )}

        <p className="text-base text-[var(--color-ink-muted)]">
          {t.emergencyShortcutTip}
        </p>
      </section>

      <section aria-labelledby="emergency-contacts-heading" className="border-t-2 border-[var(--color-hairline-subtle)] pt-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="emergency-contacts-heading" className="font-display text-2xl font-bold text-[var(--color-ink)]">
            {t.emergencyStatusTitle}
          </h2>
          <button
            type="button"
            onClick={onOpenSettings}
            className="ns-btn ns-btn-secondary min-h-[56px] px-5 py-2 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] text-base font-bold cursor-pointer transition-colors"
          >
            Edit contacts
          </button>
        </div>

        {coords && (
          <div className="flex items-center gap-3 text-base text-[var(--color-ink)] font-mono tabular-nums p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)]">
            <MapPin className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              Location: {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
            </span>
          </div>
        )}

        {contacts.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[var(--color-hairline)] p-6 text-base text-[var(--color-ink-muted)]">
            Add trusted family members or neighbors in Settings to configure emergency alerts.
          </div>
        ) : (
          <ul className="space-y-3">
            {contacts.map((contact) => {
              const status = statuses.find((s) => s.contactId === contact.id);
              return (
                <li key={contact.id} className="p-5 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-bold text-[var(--color-ink)] break-words">
                        {contact.name}
                      </p>
                      <p className="text-base text-[var(--color-ink-muted)] tabular-nums">
                        {contact.relation} · <span className="font-mono">{contact.phone}</span>
                      </p>
                    </div>
                    {status && (
                      <span
                        className={`text-base font-bold flex items-center gap-2 shrink-0 px-3 py-1 rounded-lg border-2 ${
                          status.status === 'failed'
                            ? 'border-[var(--color-crimson)] bg-[var(--color-crimson-soft)] text-[var(--color-ink)]'
                            : 'border-[var(--color-focus)] bg-[var(--color-surface-muted)] text-[var(--color-ink)]'
                        }`}
                      >
                        {status.status === 'failed' ? (
                          <XCircle className="w-5 h-5 text-[var(--color-crimson)] shrink-0" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                        )}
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
                    <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
                      {status.detail}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {smsBody && (
          <div className="pt-4 border-t-2 border-[var(--color-hairline-subtle)] space-y-2">
            <h3 className="text-base font-bold text-[var(--color-ink)]">Message preview</h3>
            <p className="text-base leading-relaxed text-[var(--color-ink)] bg-[var(--color-surface)] border-2 border-[var(--color-hairline)] rounded-2xl p-5">
              {smsBody}
            </p>
          </div>
        )}
      </section>

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-emergency-title"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="bg-[var(--color-canvas)] border-4 border-[var(--color-focus)] rounded-2xl max-w-lg w-full p-6 space-y-5">
            <h2 id="confirm-emergency-title" className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2">
              <AlertTriangle className="w-7 h-7 text-[var(--color-crimson)] shrink-0" aria-hidden="true" />
              <span>{t.emergencyConfirmTitle}</span>
            </h2>
            <p className="text-base leading-relaxed text-[var(--color-ink)]">
              {t.emergencyConfirmBody}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <button
                ref={cancelBtnRef}
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  primaryBtnRef.current?.focus();
                }}
                className="ns-btn ns-btn-secondary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] font-bold text-base cursor-pointer transition-colors"
              >
                {t.emergencyCancel}
              </button>
              <button
                type="button"
                onClick={() => void runAlert()}
                className="ns-btn ns-btn-primary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] font-bold text-base cursor-pointer transition-colors"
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
