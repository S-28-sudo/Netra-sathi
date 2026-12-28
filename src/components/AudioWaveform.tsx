import { useEffect, useRef, useState } from 'react';
import { Mic, Radio } from 'lucide-react';
import {
  classifyAudioLevel,
  computeFallbackBars,
  computeReducedMotionBars,
  computeWaveformBars,
  formatAudioLevelLabel,
  type AudioLevelCategory,
} from '../lib/audioWaveform';

interface AudioWaveformProps {
  active: boolean;
  /** Optional externally-owned MediaStream (e.g. from MediaRecorder) to avoid opening a second mic stream. */
  stream?: MediaStream | null;
  mode?: 'command' | 'recording';
  label?: string;
  interimTranscript?: string;
  barCount?: number;
  className?: string;
}

type SignalSource = 'idle' | 'live' | 'fallback';

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AudioWaveform({
  active,
  stream = null,
  mode = 'command',
  label,
  interimTranscript = '',
  barCount = 28,
  className = '',
}: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barsRef = useRef<number[]>(Array.from({ length: barCount }, () => 0.08));
  const signalSourceRef = useRef<SignalSource>('idle');
  const [signalSource, setSignalSource] = useState<SignalSource>('idle');
  const [levelCategory, setLevelCategory] = useState<AudioLevelCategory>('quiet');
  const [reducedMotion, setReducedMotion] = useState<boolean>(readPrefersReducedMotion);

  // Track user's reduced-motion preference dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Audio capture + DPR-scaled canvas rendering lifecycle
  useEffect(() => {
    if (barsRef.current.length !== barCount) {
      barsRef.current = Array.from({ length: barCount }, () => 0.08);
    }
    if (!active) {
      setSignalSource('idle');
      setLevelCategory('quiet');
      return;
    }

    let cancelled = false;
    let rafId: number | null = null;
    let reducedTimer: number | null = null;
    let audioCtx: AudioContext | null = null;
    let sourceNode: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let ownedStream: MediaStream | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    let lastLevelUpdate = 0;
    const startedAt = performance.now();

    const drawBars = (bars: number[], isFallback: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cssWidth = canvas.clientWidth || 300;
      const cssHeight = canvas.clientHeight || 68;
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
      const activeColor = styles.getPropertyValue('--color-focus').trim() || '#ffd60a';
      const mutedColor = styles.getPropertyValue('--color-hairline-subtle').trim() || '#5c5c5c';

      const centerY = cssHeight / 2;
      // Subtle horizontal baseline for spatial orientation
      ctx.fillStyle = mutedColor;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(0, centerY - 1, cssWidth, 2);

      const count = bars.length;
      const gap = count > 20 ? 4 : 5;
      const totalGap = gap * Math.max(0, count - 1);
      const barWidth = Math.max(3, (cssWidth - totalGap) / Math.max(1, count));
      const maxBarHeight = Math.max(12, cssHeight - 10);
      const radius = Math.min(barWidth / 2, 4);

      ctx.globalAlpha = isFallback ? 0.8 : 1;
      ctx.fillStyle = activeColor;

      for (let i = 0; i < count; i++) {
        const value = Math.min(1, Math.max(0.08, bars[i] ?? 0.08));
        const h = Math.max(4, value * maxBarHeight);
        const x = i * (barWidth + gap);
        const y = centerY - h / 2;

        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(x, y, barWidth, h, radius);
        } else {
          ctx.rect(x, y, barWidth, h);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const updateFrame = (usingFallback: boolean) => {
      if (cancelled) return;
      const now = performance.now();
      let nextBars: number[];

      if (!usingFallback && analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        const rawBars = computeWaveformBars(freqData, barCount);
        if (reducedMotion) {
          const avg = rawBars.reduce((acc, v) => acc + v, 0) / Math.max(1, rawBars.length);
          nextBars = computeReducedMotionBars(avg, barCount);
        } else {
          nextBars = rawBars;
        }
      } else {
        const elapsedSec = (now - startedAt) / 1000;
        nextBars = reducedMotion
          ? computeReducedMotionBars(0.35, barCount)
          : computeFallbackBars(elapsedSec, barCount);
      }

      barsRef.current = nextBars;
      drawBars(nextBars, usingFallback);

      if (now - lastLevelUpdate >= 180) {
        lastLevelUpdate = now;
        const cat = classifyAudioLevel(nextBars);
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
        if (!cancelled) startRenderLoop(false);
      } catch {
        if (!cancelled) startRenderLoop(true);
      }
    };

    // Draw initial baseline immediately so container never flashes blank
    drawBars(barsRef.current, true);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvasRef.current
        ? new ResizeObserver(() => {
            drawBars(barsRef.current, signalSourceRef.current !== 'live');
          })
        : null;
    if (resizeObserver && canvasRef.current) {
      resizeObserver.observe(canvasRef.current);
    }

    void setup();

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (reducedTimer !== null) window.clearInterval(reducedTimer);
      resizeObserver?.disconnect();
      try {
        sourceNode?.disconnect();
      } catch {
        // Already disconnected
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
      // Only stop tracks we opened internally; never stop caller-owned stream
      if (ownedStream) {
        ownedStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [active, stream, barCount, reducedMotion]);

  if (!active) return null;

  const headingText =
    label || (mode === 'recording' ? 'Recording voice note' : 'Listening for voice command');
  const levelText =
    signalSource === 'fallback' ? 'Listening' : formatAudioLevelLabel(levelCategory);

  return (
    <div
      data-testid="audio-waveform"
      data-signal-source={signalSource}
      className={`rounded-2xl border-2 border-[var(--color-focus)] bg-[var(--color-canvas)] p-4 space-y-3 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2 min-w-0">
          {signalSource === 'fallback' ? (
            <Radio className="w-5 h-5 shrink-0" aria-hidden="true" />
          ) : (
            <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
          )}
          <span className="break-words">{headingText}</span>
        </p>

        <span className="text-sm font-bold text-[var(--color-ink)] px-3 py-1 rounded-lg border-2 border-[var(--color-focus)] bg-[var(--color-surface)] shrink-0 tabular-nums">
          {levelText}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="w-full h-16 sm:h-20 block"
      />

      {interimTranscript && (
        <p className="text-base font-bold text-[var(--color-ink)] border-t border-[var(--color-hairline-subtle)] pt-2.5 break-words">
          “{interimTranscript}”
        </p>
      )}

      {signalSource === 'fallback' && (
        <p className="text-sm text-[var(--color-ink-muted)] leading-snug">
          Live microphone level preview is unavailable on this browser, but listening is active.
        </p>
      )}
    </div>
  );
}
