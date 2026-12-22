import React, { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Play, AlertTriangle, RotateCcw } from 'lucide-react';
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
    setLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      setPreviewUrl(dataUrl);
      const res = await scanCashImage(dataUrl, source);
      setResult(res);
      if (autoSpeak) announce(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to identify banknote.');
    } finally {
      setLoading(false);
    }
  };

  const handlePractice = () => {
    setError(null);
    setPreviewUrl(null);
    const sample = getPracticeCashResult();
    setResult(sample);
    if (autoSpeak) announce(sample);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
          {t.cashHeading}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] max-w-[62ch]">
          {t.cashPositionTip}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          {scanAvailable === false && (
            <div className="rounded-2xl bg-[var(--color-crimson-soft)] border border-[var(--color-crimson)]/40 p-3.5 text-sm text-[var(--color-ink)]" role="status">
              Live banknote scanning is currently unavailable on this server. You can still use the practice ₹100 sample below.
            </div>
          )}

          <div className="bg-[var(--color-ochre-soft)] border border-[var(--color-ochre)]/30 rounded-2xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--color-ochre)] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-[var(--color-ink)]">
              {t.cashDisclaimer}
            </p>
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0], 'camera');
              e.currentTarget.value = '';
            }}
          />
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0], 'upload');
              e.currentTarget.value = '';
            }}
          />

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={loading}
              className="w-full min-h-[56px] px-5 py-3 rounded-2xl bg-[var(--color-banyan)] text-white hover:bg-[var(--color-banyan-hover)] font-semibold text-base flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t.scanCamera}</span>
            </button>

            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={loading}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-semibold text-base flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t.uploadPhoto}</span>
            </button>

            <button
              type="button"
              onClick={handlePractice}
              disabled={loading}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--color-surface-muted)] text-[var(--color-ink)] hover:bg-[var(--color-hairline)]/60 font-semibold text-base flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Play className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t.cashPracticeBtn}</span>
            </button>
          </div>

          {previewUrl && (
            <div className="rounded-2xl overflow-hidden border border-[var(--color-hairline)] bg-[var(--color-surface-muted)]">
              <img
                src={previewUrl}
                alt="Captured banknote preview"
                referrerPolicy="no-referrer"
                className="w-full max-h-52 object-contain"
              />
            </div>
          )}

          <p className="text-xs text-[var(--color-ink-muted)] mt-auto">
            Supported classes: ₹10 · ₹20 · ₹50 · ₹100 · ₹200 · ₹500 · Other
          </p>
        </div>

        <div className="lg:col-span-7 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          {loading && (
            <div className="py-16 text-center text-base font-medium text-[var(--color-banyan)]" role="status">
              Checking banknote image…
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl bg-[var(--color-crimson-soft)] border border-[var(--color-crimson)]/40 p-5 text-sm text-[var(--color-ink)]" role="alert">
              {error}
            </div>
          )}

          {!loading && !error && !result && (
            <div className="py-14 space-y-4">
              <p className="text-base text-[var(--color-ink-muted)] leading-relaxed max-w-[50ch]">
                {t.cashNoScanYet}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-2">
                {['10', '20', '50', '100', '200', '500'].map((d) => (
                  <div
                    key={d}
                    className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface-muted)]/60 py-3 text-center font-mono text-sm font-semibold text-[var(--color-ink)] tabular-nums"
                  >
                    ₹{d}
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && result && (
            <div className="space-y-6">
              {result.accepted && result.denomination && result.denomination !== 'other' ? (
                <>
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-[var(--color-ink-muted)]">
                      {result.source === 'practice' ? t.cashPracticeBadge : t.cashAcceptedPrefix}
                    </p>
                    <p className="font-display text-6xl sm:text-7xl font-bold tracking-tight text-[var(--color-banyan)] tabular-nums">
                      ₹{result.denomination}
                    </p>
                  </div>

                  {result.source === 'practice' && (
                    <div
                      className="rounded-2xl border-2 border-dashed border-[#6d5c9a]/50 bg-[#f1eef7] dark:bg-[#231f30] p-6 flex items-center justify-between gap-4"
                      aria-label="Simulated practice 100 rupee card"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#4c3e73] dark:text-[#c7bce6]">
                          SIMULATED PRACTICE SAMPLE
                        </p>
                        <p className="text-sm text-[var(--color-ink-muted)]">
                          One Hundred Rupees · Not real currency
                        </p>
                      </div>
                      <span className="font-mono text-3xl font-bold text-[#4c3e73] dark:text-[#c7bce6] tabular-nums">
                        ₹100
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-2">
                  <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--color-ochre)]">
                    {t.cashRejectedTitle}
                  </p>
                </div>
              )}

              <p className="text-base leading-relaxed text-[var(--color-ink-muted)]">
                {result.reason}
              </p>

              {(result.topProbability !== null || result.margin !== null) && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[var(--color-hairline)]">
                  <div>
                    <p className="text-xs text-[var(--color-ink-muted)]">Method</p>
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      {result.method === 'model' ? '7-class check' : 'OCR fallback'}
                    </p>
                  </div>
                  {result.topProbability !== null && (
                    <div>
                      <p className="text-xs text-[var(--color-ink-muted)]">Top probability</p>
                      <p className="font-mono text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                        {(result.topProbability * 100).toFixed(0)}%
                      </p>
                    </div>
                  )}
                  {result.margin !== null && (
                    <div>
                      <p className="text-xs text-[var(--color-ink-muted)]">Margin over 2nd</p>
                      <p className="font-mono text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                        {(result.margin * 100).toFixed(0)}%
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-[var(--color-hairline)]">
                <button
                  type="button"
                  onClick={() => announce(result)}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--color-banyan)] text-white hover:bg-[var(--color-banyan-hover)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.repeatLast}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
