import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { AudioWaveform as WaveIcon, BarChart3, Mic, Radio, Square, Check } from 'lucide-react';
import {
  classifyAudioLevel,
  computeFallbackBars,
  computeReducedMotionBars,
  computeTimeDomainWave,
  computeWaveformBars,
  formatAudioLevelLabel,
  smoothWaveformBars,
  updatePeakCaps,
  type AudioLevelCategory,
} from '../lib/audioWaveform';

export type WaveformStyle = 'bars' | 'wave';

interface AudioWaveformProps {
  active: boolean;
  /** Keep the interactive canvas visible in standby mode (used inside HomeView). */
  alwaysShow?: boolean;
  /** Optional click/keyboard toggle handler making the canvas directly interactive. */
  onToggle?: () => void;
  /** Disables interaction when speech recognition is unsupported. */
  disabled?: boolean;
  /** Shows accessible Bars / Wave mode switcher buttons (min 56px tall). */
  showStyleToggle?: boolean;
  defaultStyle?: WaveformStyle;
  /** Optional externally-owned MediaStream (e.g. from MediaRecorder) to avoid opening a second mic stream. */
  stream?: MediaStream | null;
  mode?: 'command' | 'recording';
  label?: string;
  idleLabel?: string;
  interimTranscript?: string;
  barCount?: number;
  className?: string;
}

type SignalSource = 'idle' | 'live' | 'fallback';

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function buildIdleBars(barCount: number): number[] {
  const safe = Math.max(0, Math.floor(barCount));
  const mid = (safe - 1) / 2;
  const maxDist = Math.max(1, mid);
  return Array.from({ length: safe }, (_, i) => {
    const dist = Math.abs(i - mid) / maxDist;
    return Number((0.08 + 0.14 * (1 - dist * dist)).toFixed(4));
  });
}

export function AudioWaveform({
  active,
  alwaysShow = false,
  onToggle,
  disabled = false,
  showStyleToggle = false,
  defaultStyle = 'bars',
  stream = null,
  mode = 'command',
  label,
  idleLabel,
  interimTranscript = '',
  barCount = 28,
  className = '',
}: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barsRef = useRef<number[]>(buildIdleBars(barCount));
  const peaksRef = useRef<number[]>(buildIdleBars(barCount));
  const waveRef = useRef<number[]>(Array.from({ length: 64 }, () => 0));
  const signalSourceRef = useRef<SignalSource>('idle');
  const styleRef = useRef<WaveformStyle>(defaultStyle);
  const hoverRatioRef = useRef<number | null>(null);

  const [visualStyle, setVisualStyle] = useState<WaveformStyle>(defaultStyle);
  const [signalSource, setSignalSource] = useState<SignalSource>('idle');
  const [levelCategory, setLevelCategory] = useState<AudioLevelCategory>('quiet');
  const [hoverPercent, setHoverPercent] = useState<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(readPrefersReducedMotion);

  styleRef.current = visualStyle;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const drawSnapshot = (
    bars: number[],
    peaks: number[],
    wavePoints: number[],
    isActive: boolean,
    isFallback: boolean
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssWidth = canvas.clientWidth || 300;
    const cssHeight = canvas.clientHeight || 84;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(cssWidth * dpr));
    const targetH = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const styles = getComputedStyle(document.documentElement);
    const focusColor = styles.getPropertyValue('--color-focus').trim() || '#ffd60a';
    const inkColor = styles.getPropertyValue('--color-ink').trim() || '#ffffff';
    const mutedColor = styles.getPropertyValue('--color-hairline-subtle').trim() || '#5c5c5c';

    const centerY = cssHeight / 2;
    const hoverRatio = hoverRatioRef.current;

    // Horizontal center axis line for clear low-vision orientation
    ctx.fillStyle = mutedColor;
    ctx.globalAlpha = isActive ? 0.5 : 0.65;
    ctx.fillRect(0, centerY - 1, cssWidth, 2);

    if (styleRef.current === 'wave') {
      const count = wavePoints.length;
      const amp = Math.max(14, (cssHeight - 16) / 2);

      // Subtle envelope fill for active live signal
      if (isActive && count > 1) {
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        for (let i = 0; i < count; i++) {
          const x = (i / (count - 1)) * cssWidth;
          const y = centerY - (wavePoints[i] ?? 0) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(cssWidth, centerY);
        ctx.closePath();
        ctx.fillStyle = focusColor;
        ctx.globalAlpha = isFallback ? 0.14 : 0.22;
        ctx.fill();
      }

      // Main high-contrast continuous curve
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const x = count > 1 ? (i / (count - 1)) * cssWidth : cssWidth / 2;
        const y = centerY - (wavePoints[i] ?? 0) * amp;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          const prevX = ((i - 1) / (count - 1)) * cssWidth;
          const prevY = centerY - (wavePoints[i - 1] ?? 0) * amp;
          const midX = (prevX + x) / 2;
          ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + y) / 2);
        }
      }
      ctx.strokeStyle = isActive ? focusColor : mutedColor;
      ctx.lineWidth = isActive ? 3.5 : 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.globalAlpha = isActive ? (isFallback ? 0.85 : 1) : 0.7;
      ctx.stroke();

      // Interactive pointer marker dot
      if (hoverRatio !== null && count > 1) {
        const hx = Math.max(4, Math.min(cssWidth - 4, hoverRatio * cssWidth));
        const idx = Math.min(count - 1, Math.max(0, Math.round(hoverRatio * (count - 1))));
        const hy = centerY - (wavePoints[idx] ?? 0) * amp;

        ctx.globalAlpha = 0.5;
        ctx.fillStyle = inkColor;
        ctx.fillRect(hx - 1, 4, 2, cssHeight - 8);

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(hx, hy, 6, 0, Math.PI * 2);
        ctx.fillStyle = inkColor;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    // Symmetrical bar visualizer with decaying peak-hold caps
    const count = bars.length;
    const gap = count > 22 ? 4 : 5;
    const totalGap = gap * Math.max(0, count - 1);
    const barWidth = Math.max(3, (cssWidth - totalGap) / Math.max(1, count));
    const maxBarHeight = Math.max(14, cssHeight - 16);
    const radius = Math.min(barWidth / 2, 4);
    const hoveredIdx =
      hoverRatio !== null
        ? Math.min(count - 1, Math.max(0, Math.floor(hoverRatio * count)))
        : -1;

    for (let i = 0; i < count; i++) {
      const value = Math.min(1, Math.max(0.08, bars[i] ?? 0.08));
      const h = Math.max(4, value * maxBarHeight);
      const x = i * (barWidth + gap);
      const y = centerY - h / 2;
      const isHovered = i === hoveredIdx;

      ctx.globalAlpha = isActive ? (isFallback ? 0.8 : 1) : isHovered ? 0.9 : 0.45;
      ctx.fillStyle = isHovered ? inkColor : isActive ? focusColor : mutedColor;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, barWidth, h, radius);
      } else {
        ctx.rect(x, y, barWidth, h);
      }
      ctx.fill();

      // Peak-hold caps for active live bars
      if (isActive && !isFallback) {
        const peakVal = Math.min(1, Math.max(value, peaks[i] ?? value));
        const peakHalfH = (peakVal * maxBarHeight) / 2;
        if (peakHalfH - h / 2 >= 3) {
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = inkColor;
          ctx.fillRect(x, centerY - peakHalfH - 2, barWidth, 2.5);
          ctx.fillRect(x, centerY + peakHalfH - 0.5, barWidth, 2.5);
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  // Redraw immediately when idle / style / reducedMotion changes
  useEffect(() => {
    if (barsRef.current.length !== barCount) {
      barsRef.current = buildIdleBars(barCount);
      peaksRef.current = buildIdleBars(barCount);
    }
    if (!active) {
      signalSourceRef.current = 'idle';
      setSignalSource('idle');
      setLevelCategory('quiet');
      const idleBars = buildIdleBars(barCount);
      barsRef.current = idleBars;
      peaksRef.current = idleBars;
      waveRef.current = Array.from({ length: 64 }, () => 0);
      drawSnapshot(idleBars, idleBars, waveRef.current, false, false);
    } else {
      drawSnapshot(
        barsRef.current,
        peaksRef.current,
        waveRef.current,
        true,
        signalSourceRef.current !== 'live'
      );
    }
  }, [active, barCount, visualStyle, reducedMotion, alwaysShow]);

  // Keep canvas crisp on resize in both idle and active states
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      drawSnapshot(
        barsRef.current,
        peaksRef.current,
        waveRef.current,
        active,
        signalSourceRef.current !== 'live'
      );
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [active, alwaysShow, visualStyle]);

  // Audio capture + animation loop strictly when active
  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let rafId: number | null = null;
    let reducedTimer: number | null = null;
    let audioCtx: AudioContext | null = null;
    let sourceNode: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let ownedStream: MediaStream | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    let timeData: Uint8Array<ArrayBuffer> | null = null;
    let lastLevelUpdate = 0;
    const startedAt = performance.now();

    const updateFrame = (usingFallback: boolean) => {
      if (cancelled) return;
      const now = performance.now();
      const elapsedSec = (now - startedAt) / 1000;
      let targetBars: number[];
      let nextWave: number[];

      if (!usingFallback && analyser && freqData && timeData) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
        const rawBars = computeWaveformBars(freqData, barCount);
        if (reducedMotion) {
          const avg = rawBars.reduce((acc, v) => acc + v, 0) / Math.max(1, rawBars.length);
          targetBars = computeReducedMotionBars(avg, barCount);
          nextWave = Array.from({ length: 64 }, (_, i) => {
            const env = Math.sin((i / 63) * Math.PI);
            return Number((avg * 0.45 * env * Math.sin((i / 63) * Math.PI * 4)).toFixed(4));
          });
        } else {
          targetBars = smoothWaveformBars(barsRef.current, rawBars);
          nextWave = computeTimeDomainWave(timeData, 64);
        }
      } else {
        targetBars = reducedMotion
          ? computeReducedMotionBars(0.35, barCount)
          : smoothWaveformBars(barsRef.current, computeFallbackBars(elapsedSec, barCount), 0.35, 0.25);
        nextWave = Array.from({ length: 64 }, (_, i) => {
          const u = i / 63;
          const env = Math.sin(u * Math.PI);
          const phase = reducedMotion ? 0 : elapsedSec * 4.2;
          return Number((0.42 * env * Math.sin(u * Math.PI * 5 - phase)).toFixed(4));
        });
      }

      const nextPeaks = updatePeakCaps(peaksRef.current, targetBars);
      barsRef.current = targetBars;
      peaksRef.current = nextPeaks;
      waveRef.current = nextWave;
      drawSnapshot(targetBars, nextPeaks, nextWave, true, usingFallback);

      if (now - lastLevelUpdate >= 180) {
        lastLevelUpdate = now;
        const cat = classifyAudioLevel(targetBars);
        setLevelCategory((prev) => (prev === cat ? prev : cat));
      }
    };

    const startRenderLoop = (usingFallback: boolean) => {
      const nextSource: SignalSource = usingFallback ? 'fallback' : 'live';
      signalSourceRef.current = nextSource;
      setSignalSource(nextSource);
      if (reducedMotion) {
        updateFrame(usingFallback);
        reducedTimer = window.setInterval(() => updateFrame(usingFallback), 320);
      } else {
        const tick = () => {
          if (cancelled) return;
          updateFrame(usingFallback);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const setup = async () => {
      let targetStream: MediaStream | null = stream;

      if (!targetStream) {
        if (!navigator.mediaDevices?.getUserMedia) {
          startRenderLoop(true);
          return;
        }
        try {
          ownedStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          if (cancelled) {
            ownedStream.getTracks().forEach((track) => track.stop());
            return;
          }
          targetStream = ownedStream;
        } catch {
          if (!cancelled) startRenderLoop(true);
          return;
        }
      }

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          startRenderLoop(true);
          return;
        }
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        sourceNode = audioCtx.createMediaStreamSource(targetStream);
        sourceNode.connect(analyser);
        freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        if (!cancelled) startRenderLoop(false);
      } catch {
        if (!cancelled) startRenderLoop(true);
      }
    };

    void setup();

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (reducedTimer !== null) window.clearInterval(reducedTimer);
      try {
        sourceNode?.disconnect();
      } catch {
        // Already disconnected
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
      if (ownedStream) {
        ownedStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [active, stream, barCount, reducedMotion]);

  if (!active && !alwaysShow) return null;

  const isInteractive = Boolean(onToggle) && !disabled;

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    const rect =
      canvasRef.current?.getBoundingClientRect() ?? e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    hoverRatioRef.current = ratio;
    const idx = Math.min(
      barsRef.current.length - 1,
      Math.max(0, Math.floor(ratio * barsRef.current.length))
    );
    const val = active ? Math.round((barsRef.current[idx] ?? 0) * 100) : null;
    setHoverPercent(val);
    drawSnapshot(
      barsRef.current,
      peaksRef.current,
      waveRef.current,
      active,
      signalSourceRef.current !== 'live'
    );
  };

  const handlePointerLeave = () => {
    hoverRatioRef.current = null;
    setHoverPercent(null);
    drawSnapshot(
      barsRef.current,
      peaksRef.current,
      waveRef.current,
      active,
      signalSourceRef.current !== 'live'
    );
  };

  const headingText = active
    ? label || (mode === 'recording' ? 'Recording voice note' : 'Listening for voice command')
    : disabled
      ? 'Voice visualizer unavailable'
      : idleLabel || 'Ready to listen — tap waveform';

  const statusBadgeText = !active
    ? 'Standby'
    : signalSource === 'fallback'
      ? 'Listening'
      : formatAudioLevelLabel(levelCategory);

  const canvasElement = (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="w-full h-20 sm:h-24 block"
    />
  );

  return (
    <div
      data-testid="audio-waveform"
      data-signal-source={active ? signalSource : 'idle'}
      data-visual-style={visualStyle}
      className={`rounded-2xl border-2 bg-[var(--color-canvas)] p-4 space-y-3 transition-colors ${
        active
          ? 'border-[var(--color-focus)]'
          : 'border-[var(--color-hairline-subtle)]'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2 min-w-0">
          {!active ? (
            <WaveIcon className="w-5 h-5 shrink-0 text-[var(--color-ink-muted)]" aria-hidden="true" />
          ) : signalSource === 'fallback' ? (
            <Radio className="w-5 h-5 shrink-0" aria-hidden="true" />
          ) : (
            <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
          )}
          <span className="break-words">{headingText}</span>
        </p>

        <span
          className={`text-sm font-bold text-[var(--color-ink)] px-3 py-1 rounded-lg border-2 shrink-0 tabular-nums ${
            active
              ? 'border-[var(--color-focus)] bg-[var(--color-surface)]'
              : 'border-[var(--color-hairline)] bg-[var(--color-surface)]'
          }`}
        >
          {hoverPercent !== null && active ? `${hoverPercent}%` : statusBadgeText}
        </span>
      </div>

      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          aria-pressed={active}
          aria-label={
            disabled
              ? 'Voice commands unavailable in this browser'
              : active
                ? 'Stop voice command listening'
                : 'Start voice command listening'
          }
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className={`w-full min-h-[96px] p-2 rounded-xl border-2 bg-[var(--color-surface)] transition-colors block text-left ${
            isInteractive
              ? 'cursor-pointer hover:border-[var(--color-focus)]'
              : 'cursor-not-allowed opacity-70'
          } ${
            active
              ? 'border-[var(--color-focus)]'
              : 'border-[var(--color-hairline)]'
          }`}
        >
          {canvasElement}
          <span className="mt-1 flex items-center justify-center gap-1.5 text-sm font-bold text-[var(--color-ink-muted)]">
            {active ? (
              <>
                <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tap waveform to stop</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{disabled ? 'Voice input unavailable' : 'Tap waveform to speak'}</span>
              </>
            )}
          </span>
        </button>
      ) : (
        <div
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="w-full p-2 rounded-xl border-2 border-[var(--color-hairline-subtle)] bg-[var(--color-surface)]"
        >
          {canvasElement}
        </div>
      )}

      {showStyleToggle && (
        <div
          role="group"
          aria-label="Waveform display style"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <button
            type="button"
            aria-pressed={visualStyle === 'bars'}
            onClick={() => setVisualStyle('bars')}
            className={`ns-btn w-full min-h-[56px] px-3 py-2 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              visualStyle === 'bars'
                ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
                : 'ns-btn-secondary bg-[var(--color-canvas)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
            }`}
          >
            {visualStyle === 'bars' && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
            <BarChart3 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Bars</span>
          </button>

          <button
            type="button"
            aria-pressed={visualStyle === 'wave'}
            onClick={() => setVisualStyle('wave')}
            className={`ns-btn w-full min-h-[56px] px-3 py-2 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              visualStyle === 'wave'
                ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
                : 'ns-btn-secondary bg-[var(--color-canvas)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
            }`}
          >
            {visualStyle === 'wave' && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
            <WaveIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Wave</span>
          </button>
        </div>
      )}

      {interimTranscript && (
        <p className="text-base font-bold text-[var(--color-ink)] border-t border-[var(--color-hairline-subtle)] pt-2.5 break-words">
          “{interimTranscript}”
        </p>
      )}

      {active && signalSource === 'fallback' && (
        <p className="text-sm text-[var(--color-ink-muted)] leading-snug">
          Live microphone level preview is unavailable on this browser, but listening is active.
        </p>
      )}
    </div>
  );
}
