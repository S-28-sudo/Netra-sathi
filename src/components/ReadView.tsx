import React, { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Play, Pause, RotateCcw, Square, AlertTriangle, FileText, Pill } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { ReadMode, ReadScanResult } from '../lib/types';
import { checkServerHealth, fileToDataUrl, getPracticeReadResult, scanReadImage } from '../lib/deviceBridge';

interface ReadViewProps {
  t: AppStrings;
  mode: ReadMode;
  onModeChange: (mode: ReadMode) => void;
  onSpeak: (text: string) => void;
  onPauseSpeech: () => void;
  onResumeSpeech: () => void;
  onStopSpeech: () => void;
  autoSpeak: boolean;
}

export function ReadView({
  t,
  mode,
  onModeChange,
  onSpeak,
  onPauseSpeech,
  onResumeSpeech,
  onStopSpeech,
  autoSpeak,
}: ReadViewProps) {
  const [result, setResult] = useState<ReadScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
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

  const announceResult = (res: ReadScanResult) => {
    const parts: string[] = [];
    if (res.mode === 'medicine' && res.medicine) {
      parts.push(t.medicineSafetyHeading);
      if (res.medicine.strengths.length > 0) {
        parts.push(`${t.strengthLabel}: ${res.medicine.strengths.join(', ')}`);
      }
      if (res.medicine.possibleExpiry) {
        parts.push(`${t.expiryLabel}: ${res.medicine.possibleExpiry}`);
        if (res.medicine.expiryIsPast) {
          parts.push(t.expiryPastWarning);
        }
      }
      parts.push(t.medicineSafetyNote);
    }
    if (res.lines.length > 0) {
      parts.push(res.lines.join('. '));
    }
    if (parts.length > 0) {
      setIsPaused(false);
      onSpeak(parts.join('. '));
    }
  };

  const handleFile = async (file: File | undefined, source: 'camera' | 'upload') => {
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      setPreviewUrl(dataUrl);
      const scanRes = await scanReadImage(dataUrl, mode, source);
      setResult(scanRes);
      if (autoSpeak) announceResult(scanRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read this image.');
    } finally {
      setLoading(false);
    }
  };

  const handlePractice = () => {
    setError(null);
    setPreviewUrl(null);
    const sample = getPracticeReadResult(mode);
    setResult(sample);
    if (autoSpeak) announceResult(sample);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
            {t.readTitle}
          </h1>
          <p className="text-base text-[var(--color-ink-muted)] max-w-[60ch]">
            {t.readDesc}
          </p>
        </div>

        {/* Mode selector: Printed text | Medicine label */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[var(--color-surface-muted)] rounded-2xl shrink-0" role="tablist" aria-label="Reading mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'text'}
            onClick={() => { onModeChange('text'); setResult(null); setError(null); }}
            className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              mode === 'text'
                ? 'bg-[var(--color-surface)] text-[var(--color-banyan)] shadow-sm'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.modeText}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'medicine'}
            onClick={() => { onModeChange('medicine'); setResult(null); setError(null); }}
            className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              mode === 'medicine'
                ? 'bg-[var(--color-surface)] text-[var(--color-ochre)] shadow-sm'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Pill className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.modeMedicine}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Capture controls */}
        <div className="lg:col-span-5 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          {scanAvailable === false && (
            <div className="rounded-2xl bg-[var(--color-crimson-soft)] border border-[var(--color-crimson)]/40 p-3.5 text-sm text-[var(--color-ink)]" role="status">
              Live image scanning is currently unavailable on this server. You can still use the practice sample below.
            </div>
          )}

          {mode === 'medicine' && (
            <div className="bg-[var(--color-ochre-soft)] border border-[var(--color-ochre)]/30 rounded-2xl p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--color-ochre)] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm leading-relaxed text-[var(--color-ink)]">
                {t.medicineSafetyNote}
              </p>
            </div>
          )}

          <div className="space-y-3">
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
              <span>{t.tryPracticeSample}</span>
            </button>
          </div>

          {previewUrl && (
            <div className="mt-2 rounded-2xl overflow-hidden border border-[var(--color-hairline)] bg-[var(--color-surface-muted)]">
              <img
                src={previewUrl}
                alt="Captured document preview"
                referrerPolicy="no-referrer"
                className="w-full max-h-56 object-contain"
              />
            </div>
          )}

          {result?.source === 'practice' && mode === 'medicine' && (
            <div className="rounded-2xl border border-dashed border-[var(--color-ochre)]/60 bg-[var(--color-ochre-soft)]/60 p-4 text-center space-y-1">
              <p className="text-xs font-semibold text-[var(--color-ochre)]">
                FICTIONAL PRACTICE SAMPLE
              </p>
              <p className="font-display text-lg font-bold text-[var(--color-ink)]">
                Paracetamol Tablets IP · 500 mg
              </p>
              <p className="font-mono text-sm text-[var(--color-ink-muted)] tabular-nums">
                MFG 04/2022 · EXP 03/2024
              </p>
            </div>
          )}
        </div>

        {/* Right: Results & spoken playback controls */}
        <div className="lg:col-span-7 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
                {t.lineByLine}
              </h2>
              {result && (
                <span className="text-sm text-[var(--color-ink-muted)] tabular-nums">
                  {result.source === 'practice' ? 'Practice sample' : 'Scanned image'}
                </span>
              )}
            </div>

            {loading && (
              <div className="py-12 text-center text-base font-medium text-[var(--color-banyan)]" role="status">
                {t.scanningNow}
              </div>
            )}

            {!loading && error && (
              <div className="rounded-2xl bg-[var(--color-crimson-soft)] border border-[var(--color-crimson)]/40 p-4 text-sm text-[var(--color-ink)]" role="alert">
                {error}
              </div>
            )}

            {!loading && !error && !result && (
              <p className="py-10 text-base text-[var(--color-ink-muted)] leading-relaxed">
                {t.noScanYet}
              </p>
            )}

            {!loading && result && (
              <div className="space-y-5">
                {result.mode === 'medicine' && result.medicine && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[var(--color-hairline)]">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[var(--color-ink-muted)]">
                        {t.strengthLabel}
                      </p>
                      <p className="font-display text-2xl font-bold text-[var(--color-ink)] tabular-nums">
                        {result.medicine.strengths.length > 0
                          ? result.medicine.strengths.join(', ')
                          : t.strengthNotFound}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[var(--color-ink-muted)]">
                        {t.expiryLabel}
                      </p>
                      <p
                        className={`font-display text-2xl font-bold tabular-nums ${
                          result.medicine.expiryIsPast ? 'text-[var(--color-crimson)]' : 'text-[var(--color-ink)]'
                        }`}
                      >
                        {result.medicine.possibleExpiry || t.expiryNotFound}
                      </p>
                      {result.medicine.expiryIsPast && (
                        <p className="text-sm font-semibold text-[var(--color-crimson)] flex items-start gap-1.5 pt-1">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{t.expiryPastWarning}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <ol className="space-y-2.5" aria-label={t.lineByLine}>
                  {result.lines.map((line, idx) => (
                    <li
                      key={`${idx}-${line.slice(0, 12)}`}
                      className="flex items-start gap-3 pb-2.5 border-b border-[var(--color-hairline)]/60 last:border-b-0"
                    >
                      <span className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums mt-1 shrink-0 w-6">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => { setIsPaused(false); onSpeak(line); }}
                        className="text-left text-base leading-relaxed text-[var(--color-ink)] hover:text-[var(--color-banyan)] transition-colors cursor-pointer flex-1"
                      >
                        {line}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          {result && (
            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[var(--color-hairline)]">
              <button
                type="button"
                onClick={() => announceResult(result)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--color-banyan)] text-white hover:bg-[var(--color-banyan-hover)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.repeatLast}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isPaused) {
                    onResumeSpeech();
                    setIsPaused(false);
                  } else {
                    onPauseSpeech();
                    setIsPaused(true);
                  }
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                {isPaused ? <Play className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />}
                <span>{isPaused ? t.resumeReading : t.pauseReading}</span>
              </button>
              <button
                type="button"
                onClick={() => { onStopSpeech(); setIsPaused(false); }}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.stopSpeaking}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
