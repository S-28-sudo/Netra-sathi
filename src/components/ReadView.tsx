import { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Play, Pause, RotateCcw, Square, AlertTriangle, FileText, Pill, Check, Volume2, Copy, Trash2 } from 'lucide-react';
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
  const [statusMessage, setStatusMessage] = useState<string>('');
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
    setStatusMessage(t.scanningNow);
    setLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      setPreviewUrl(dataUrl);
      const scanRes = await scanReadImage(dataUrl, mode, source);
      setResult(scanRes);
      setStatusMessage(`Scan complete. ${scanRes.lines.length} readable line${scanRes.lines.length === 1 ? '' : 's'} found.`);
      if (autoSpeak) announceResult(scanRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to read this image.';
      setError(msg);
      setStatusMessage('');
    } finally {
      setLoading(false);
    }
  };

  const handlePractice = () => {
    setError(null);
    setPreviewUrl(null);
    const sample = getPracticeReadResult(mode);
    setResult(sample);
    setStatusMessage(`Loaded practice sample. ${sample.lines.length} readable lines ready.`);
    if (autoSpeak) announceResult(sample);
  };

  const handleCopyAll = async () => {
    if (!result || result.lines.length === 0) return;
    const text = result.lines.join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage('Copied all recognized lines to clipboard.');
      } else {
        setError('Clipboard copy is not available in this browser.');
      }
    } catch {
      setError('Could not copy text to clipboard. You can select the lines directly.');
    }
  };

  const handleClear = () => {
    onStopSpeech();
    setIsPaused(false);
    setResult(null);
    setPreviewUrl(null);
    setError(null);
    setStatusMessage('Cleared scan result.');
  };

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 tabIndex={-1} className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[var(--color-ink)]">
          {t.readTitle}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
          {t.readDesc}
        </p>
      </div>

      {/* Mode switcher using semantic button group with aria-pressed + icon + underline */}
      <div role="group" aria-label="Reading mode" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          aria-pressed={mode === 'text'}
          onClick={() => { onModeChange('text'); setResult(null); setPreviewUrl(null); setError(null); setStatusMessage('Switched to printed text mode.'); }}
          className={`ns-btn w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            mode === 'text'
              ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
              : 'ns-btn-secondary bg-[var(--color-surface)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
          }`}
        >
          {mode === 'text' && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
          <FileText className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{t.modeText}</span>
        </button>

        <button
          type="button"
          aria-pressed={mode === 'medicine'}
          onClick={() => { onModeChange('medicine'); setResult(null); setPreviewUrl(null); setError(null); setStatusMessage('Switched to medicine label mode.'); }}
          className={`ns-btn w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            mode === 'medicine'
              ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
              : 'ns-btn-secondary bg-[var(--color-surface)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
          }`}
        >
          {mode === 'medicine' && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
          <Pill className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{t.modeMedicine}</span>
        </button>
      </div>

      {scanAvailable === false && (
        <div role="status" aria-live="polite" className="rounded-2xl border-2 border-[var(--color-crimson)] bg-[var(--color-crimson-soft)] p-5 flex items-start gap-3 text-base text-[var(--color-ink)]">
          <AlertTriangle className="w-6 h-6 text-[var(--color-crimson)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>Notice: Live image scanning is currently unavailable on this server. You can use the practice sample below.</span>
        </div>
      )}

      {mode === 'medicine' && (
        <div className="rounded-2xl border-2 border-[var(--color-ochre)] bg-[var(--color-ochre-soft)] p-5 flex items-start gap-3 text-base text-[var(--color-ink)]">
          <AlertTriangle className="w-6 h-6 text-[var(--color-ochre)] shrink-0 mt-0.5" aria-hidden="true" />
          <p><strong>Safety notice:</strong> {t.medicineSafetyNote}</p>
        </div>
      )}

      {/* Single-column capture actions — one primary button */}
      <section aria-label="Capture image" className="space-y-4">
        <input
          ref={cameraInputRef}
          id="read-camera-input"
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
          id="read-upload-input"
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
          <span>{t.tryPracticeSample}</span>
        </button>
      </section>

      {previewUrl && (
        <figure className="rounded-2xl overflow-hidden border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] p-4 space-y-2">
          <img
            src={previewUrl}
            alt="Captured document preview"
            referrerPolicy="no-referrer"
            className="w-full max-h-72 object-contain mx-auto rounded-lg"
          />
          <figcaption className="text-sm text-[var(--color-ink-muted)] text-center">
            Selected image preview
          </figcaption>
        </figure>
      )}

      {/* Results & live regions */}
      <section aria-labelledby="read-results-heading" className="border-t-2 border-[var(--color-hairline-subtle)] pt-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="read-results-heading" className="font-display text-2xl font-bold text-[var(--color-ink)]">
            {t.lineByLine}
          </h2>
          {result && (
            <span className="text-sm font-bold text-[var(--color-ink-muted)] px-3 py-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface)]">
              {result.source === 'practice' ? 'Practice sample' : 'Scanned image'}
            </span>
          )}
        </div>

        <div role="status" aria-live="polite" className={loading || statusMessage ? 'block' : 'sr-only'}>
          {loading ? (
            <div className="p-5 rounded-2xl border-2 border-[var(--color-focus)] bg-[var(--color-surface)] text-base font-bold text-[var(--color-ink)]">
              Loading: {t.scanningNow}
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
          <div className="rounded-2xl border-2 border-dashed border-[var(--color-hairline)] p-6 text-base text-[var(--color-ink-muted)] leading-relaxed">
            {t.noScanYet}
          </div>
        )}

        {!loading && result && (
          <div className="space-y-6">
            {result.source === 'practice' && mode === 'medicine' && (
              <div className="rounded-2xl border-2 border-dashed border-[var(--color-ochre)] bg-[var(--color-ochre-soft)] p-5 space-y-1">
                <p className="text-sm font-bold text-[var(--color-ink)]">
                  [FICTIONAL PRACTICE SAMPLE — NOT REAL MEDICINE]
                </p>
                <p className="font-display text-lg font-bold text-[var(--color-ink)]">
                  Paracetamol Tablets IP · 500 mg
                </p>
                <p className="font-mono text-base text-[var(--color-ink-muted)] tabular-nums">
                  MFG 04/2022 · EXP 03/2024
                </p>
              </div>
            )}

            {result.mode === 'medicine' && result.medicine && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b-2 border-[var(--color-hairline-subtle)]">
                <div className="p-5 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] space-y-1">
                  <p className="text-sm font-bold text-[var(--color-ink-muted)]">
                    {t.strengthLabel}
                  </p>
                  <p className="font-display text-2xl font-bold text-[var(--color-ink)] tabular-nums">
                    {result.medicine.strengths.length > 0
                      ? result.medicine.strengths.join(', ')
                      : t.strengthNotFound}
                  </p>
                </div>

                <div
                  className={`p-5 rounded-2xl border-2 space-y-1 ${
                    result.medicine.expiryIsPast
                      ? 'border-[var(--color-crimson)] bg-[var(--color-crimson-soft)]'
                      : 'border-[var(--color-hairline)] bg-[var(--color-surface)]'
                  }`}
                >
                  <p className="text-sm font-bold text-[var(--color-ink-muted)]">
                    {t.expiryLabel}
                  </p>
                  <p className="font-display text-2xl font-bold text-[var(--color-ink)] tabular-nums">
                    {result.medicine.possibleExpiry || t.expiryNotFound}
                  </p>
                  {result.medicine.expiryIsPast && (
                    <p className="text-base font-bold text-[var(--color-ink)] flex items-start gap-2 pt-1">
                      <AlertTriangle className="w-5 h-5 text-[var(--color-crimson)] shrink-0 mt-1" aria-hidden="true" />
                      <span>Warning (Past date): {t.expiryPastWarning}</span>
                    </p>
                  )}
                </div>
              </div>
            )}

            {result.lines.length === 0 ? (
              <div role="status" aria-live="polite" className="rounded-2xl border-2 border-[var(--color-ochre)] bg-[var(--color-ochre-soft)] p-5 flex items-start gap-3 text-base text-[var(--color-ink)]">
                <AlertTriangle className="w-6 h-6 text-[var(--color-ochre)] shrink-0 mt-0.5" aria-hidden="true" />
                <span>No readable text was found in this image. Try taking a clearer photo in good light.</span>
              </div>
            ) : (
              <ol className="space-y-3" aria-label={t.lineByLine}>
                {result.lines.map((line, idx) => (
                  <li key={`${idx}-${line.slice(0, 12)}`}>
                    <button
                      type="button"
                      onClick={() => { setIsPaused(false); onSpeak(line); }}
                      className="group w-full min-h-[60px] p-4 rounded-2xl border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-muted)] text-left flex items-start gap-3 cursor-pointer transition-colors"
                    >
                      <span className="font-mono text-base font-bold text-[var(--color-ink-muted)] tabular-nums shrink-0 pt-0.5">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span className="text-base leading-relaxed text-[var(--color-ink)] break-words flex-1">
                        {line}
                      </span>
                      <span className="shrink-0 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink-muted)] group-hover:text-[var(--color-ink)] pt-0.5">
                        <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">Speak</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}

            {/* Optional read-aloud controls */}
            <div className="space-y-4 pt-4 border-t-2 border-[var(--color-hairline-subtle)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => announceResult(result)}
                  className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Read aloud</span>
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
                  className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {isPaused ? <Play className="w-5 h-5 shrink-0" aria-hidden="true" /> : <Pause className="w-5 h-5 shrink-0" aria-hidden="true" />}
                  <span>{isPaused ? t.resumeReading : t.pauseReading}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onStopSpeech(); setIsPaused(false); }}
                  className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Square className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{t.stopSpeaking}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyAll()}
                  disabled={result.lines.length === 0}
                  className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  <Copy className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Copy all text</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleClear}
                className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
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
