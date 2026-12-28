import { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Play, AlertTriangle, RotateCcw, CheckCircle2, Trash2 } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { CashScanResult } from '../lib/types';
import { checkServerHealth, fileToDataUrl, getPracticeCashResult, scanCashImage } from '../lib/deviceBridge';

interface CashViewProps {
  t: AppStrings;
  onSpeak: (text: string) => void;
  autoSpeak: boolean;
}

export function CashView({ t, onSpeak, autoSpeak }: CashViewProps) {
  const [result, setResult] = useState<CashScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanAvailable, setScanAvailable] = useState<boolean | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void checkServerHealth().then((health) => {
      if (active) setScanAvailable(health.scanAvailable);
    });
    return () => {
      active = false;
    };
  }, []);

  const announce = (res: CashScanResult) => {
    if (res.accepted && res.denomination && res.denomination !== 'other') {
      const label =
        res.source === 'practice'
          ? `${t.cashPracticeBadge}. ₹${res.denomination}. ${t.cashDisclaimer}`
          : `${t.cashAcceptedPrefix}: ₹${res.denomination}. ${t.cashDisclaimer}`;
      onSpeak(label);
    } else {
      onSpeak(`${t.cashRejectedTitle}. ${res.reason}`);
    }
  };

  const handleFile = async (file: File | undefined, source: 'camera' | 'upload') => {
    if (!file) return;
    setError(null);
    setStatusMessage('Checking banknote image…');
    setLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      setPreviewUrl(dataUrl);
      const res = await scanCashImage(dataUrl, source);
      setResult(res);
      setStatusMessage(
        res.accepted && res.denomination && res.denomination !== 'other'
          ? `Identified ₹${res.denomination} banknote.`
          : `${t.cashRejectedTitle}.`
      );
      if (autoSpeak) announce(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to identify banknote.');
      setStatusMessage('');
    } finally {
      setLoading(false);
    }
  };

  const handlePractice = () => {
    setError(null);
    setPreviewUrl(null);
    const sample = getPracticeCashResult();
    setResult(sample);
    setStatusMessage('Loaded simulated ₹100 practice sample.');
    if (autoSpeak) announce(sample);
  };

  const handleClear = () => {
    setResult(null);
    setPreviewUrl(null);
    setError(null);
    setStatusMessage('Cleared banknote result.');
  };

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 tabIndex={-1} className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[var(--color-ink)]">
          {t.cashHeading}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
          {t.cashPositionTip}
        </p>
      </div>

      {scanAvailable === false && (
        <div role="status" aria-live="polite" className="rounded-2xl border-2 border-[var(--color-crimson)] bg-[var(--color-crimson-soft)] p-5 flex items-start gap-3 text-base text-[var(--color-ink)]">
          <AlertTriangle className="w-6 h-6 text-[var(--color-crimson)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>Notice: Live banknote scanning is currently unavailable on this server. You can still use the practice ₹100 sample below.</span>
        </div>
      )}

      <div className="rounded-2xl border-2 border-[var(--color-ochre)] bg-[var(--color-ochre-soft)] p-5 flex items-start gap-3 text-base text-[var(--color-ink)]">
        <AlertTriangle className="w-6 h-6 text-[var(--color-ochre)] shrink-0 mt-0.5" aria-hidden="true" />
        <p><strong>Notice:</strong> {t.cashDisclaimer}</p>
      </div>

      <section aria-label="Capture banknote image" className="space-y-4">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label={t.scanCamera}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            void handleFile(e.target.files?.[0], 'camera');
            e.currentTarget.value = '';
          }}
        />
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          aria-label={t.uploadPhoto}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            void handleFile(e.target.files?.[0], 'upload');
            e.currentTarget.value = '';
          }}
        />

        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          disabled={loading}
          className="ns-btn-capture ns-btn-primary w-full min-h-[64px] px-6 py-4 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] font-bold text-lg flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 transition-colors"
        >
          <Camera className="w-7 h-7 shrink-0" aria-hidden="true" />
          <span>{t.scanCamera}</span>
        </button>

        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          disabled={loading}
          className="ns-btn ns-btn-secondary w-full min-h-[56px] px-6 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 transition-colors"
        >
          <Upload className="w-6 h-6 shrink-0" aria-hidden="true" />
          <span>{t.uploadPhoto}</span>
        </button>

        <button
          type="button"
          onClick={handlePractice}
          disabled={loading}
          className="ns-btn ns-btn-secondary w-full min-h-[56px] px-6 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 transition-colors"
        >
          <Play className="w-6 h-6 shrink-0" aria-hidden="true" />
          <span>{t.cashPracticeBtn}</span>
        </button>
      </section>

      {previewUrl && (
        <figure className="rounded-2xl overflow-hidden border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] p-4 space-y-2">
          <img
            src={previewUrl}
            alt="Captured banknote preview"
            referrerPolicy="no-referrer"
            className="w-full max-h-64 object-contain mx-auto rounded-lg"
          />
          <figcaption className="text-sm text-[var(--color-ink-muted)] text-center">
            Selected banknote image preview
          </figcaption>
        </figure>
      )}

      <section aria-labelledby="cash-result-heading" className="border-t-2 border-[var(--color-hairline-subtle)] pt-6 space-y-5">
        <h2 id="cash-result-heading" className="font-display text-2xl font-bold text-[var(--color-ink)]">
          Banknote result
        </h2>

        <div role="status" aria-live="polite" className={loading || statusMessage ? 'block' : 'sr-only'}>
          {loading ? (
            <div className="p-5 rounded-2xl border-2 border-[var(--color-focus)] bg-[var(--color-surface)] text-base font-bold text-[var(--color-ink)]">
              Loading: Checking banknote image…
            </div>
          ) : statusMessage ? (
            <div className="p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] text-base text-[var(--color-ink)]">
              {statusMessage}
            </div>
          ) : null}
        </div>

        {!loading && error && (
          <div role="alert" className="rounded-2xl border-2 border-[var(--color-crimson)] bg-[var(--color-crimson-soft)] p-5 flex items-start gap-3 text-base text-[var(--color-ink)]">
            <AlertTriangle className="w-6 h-6 text-[var(--color-crimson)] shrink-0 mt-0.5" aria-hidden="true" />
            <span><strong>Error:</strong> {error}</span>
          </div>
        )}

        {!loading && !error && !result && (
          <div className="rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] p-5 space-y-4">
            <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
              {t.cashNoScanYet}
            </p>
            <p className="text-sm font-bold text-[var(--color-ink-muted)]">
              Supported Indian denominations:
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {['10', '20', '50', '100', '200', '500'].map((d) => (
                <div
                  key={d}
                  className="rounded-xl border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] py-3 text-center font-mono text-base font-bold text-[var(--color-ink)] tabular-nums"
                >
                  ₹{d}
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && result && (
          <div className="space-y-5">
            {result.accepted && result.denomination && result.denomination !== 'other' ? (
              <div className="p-6 rounded-2xl border-2 border-[var(--color-focus)] bg-[var(--color-surface)] space-y-2">
                <p className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
                  <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <span>{result.source === 'practice' ? `${t.cashPracticeBadge}` : `${t.cashAcceptedPrefix}`}</span>
                </p>
                <p className="font-display text-5xl sm:text-6xl font-bold text-[var(--color-ink)] tabular-nums tracking-tight pt-1">
                  ₹{result.denomination}
                </p>
                {result.source === 'practice' && (
                  <p className="text-base text-[var(--color-ink-muted)] pt-1">
                    One Hundred Rupees — simulated practice sample, not real currency.
                  </p>
                )}
              </div>
            ) : (
              <div className="p-6 rounded-2xl border-2 border-[var(--color-ochre)] bg-[var(--color-ochre-soft)] space-y-2">
                <p className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-start gap-2">
                  <AlertTriangle className="w-6 h-6 text-[var(--color-ochre)] shrink-0 mt-1" aria-hidden="true" />
                  <span>[Not confirmed] {t.cashRejectedTitle}</span>
                </p>
              </div>
            )}

            <p className="text-base leading-relaxed text-[var(--color-ink)]">
              {result.reason}
            </p>

            {(result.topProbability !== null || result.margin !== null) && (
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t-2 border-[var(--color-hairline-subtle)]">
                <div className="p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)]">
                  <dt className="text-sm text-[var(--color-ink-muted)]">Method</dt>
                  <dd className="text-base font-bold text-[var(--color-ink)] pt-0.5">
                    {result.method === 'model' ? '7-class check' : 'OCR fallback'}
                  </dd>
                </div>
                {result.topProbability !== null && (
                  <div className="p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)]">
                    <dt className="text-sm text-[var(--color-ink-muted)]">Top probability</dt>
                    <dd className="font-mono text-base font-bold text-[var(--color-ink)] tabular-nums pt-0.5">
                      {(result.topProbability * 100).toFixed(0)}%
                    </dd>
                  </div>
                )}
                {result.margin !== null && (
                  <div className="p-4 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)]">
                    <dt className="text-sm text-[var(--color-ink-muted)]">Margin over 2nd</dt>
                    <dd className="font-mono text-base font-bold text-[var(--color-ink)] tabular-nums pt-0.5">
                      {(result.margin * 100).toFixed(0)}%
                    </dd>
                  </div>
                )}
              </dl>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => announce(result)}
                className="ns-btn ns-btn-secondary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Read result aloud</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="ns-btn ns-btn-secondary w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Trash2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Clear result</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
