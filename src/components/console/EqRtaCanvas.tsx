import { useEffect, useRef } from 'react';
import type { ChannelId, EqBand, GuideFrequencyZone } from '../../types/audio';
import type { LiveBandEngine } from '../../audio/LiveBandEngine';
import {
  clamp,
  computeCompositeEqResponseDb,
  freqToNormalizedLog,
  normalizedLogToFreq,
} from '../../audio/acousticsMath';
import { REFERENCE_PRO_PATCHES } from '../../state/presets';

interface EqRtaCanvasProps {
  channelId: ChannelId;
  hpfEnabled: boolean;
  hpfFreq: number;
  eqEnabled: boolean;
  bands: EqBand[];
  guideMode: boolean;
  guideZones: GuideFrequencyZone[];
  abCompareRef: boolean;
  isPlaying: boolean;
  engine: LiveBandEngine;
  onUpdateBand: (bandIndex: number, patch: Partial<EqBand>) => void;
}

const BAND_COLORS = ['#06B6D4', '#F59E0B', '#FF5722', '#10B981'];
const FREQ_GRID = [30, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const DB_GRID = [-15, -10, -5, 0, 5, 10, 15];

export function EqRtaCanvas({
  channelId,
  hpfEnabled,
  hpfFreq,
  eqEnabled,
  bands,
  guideMode,
  guideZones,
  abCompareRef,
  isPlaying,
  engine,
  onUpdateBand,
}: EqRtaCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragBandRef = useRef<number | null>(null);
  const fftBufRef = useRef<Float32Array<ArrayBuffer>>(new Float32Array(new ArrayBuffer(1024 * 4)));
  const propsRef = useRef({
    channelId,
    hpfEnabled,
    hpfFreq,
    eqEnabled,
    bands,
    guideMode,
    guideZones,
    abCompareRef,
    isPlaying,
  });
  propsRef.current = {
    channelId,
    hpfEnabled,
    hpfFreq,
    eqEnabled,
    bands,
    guideMode,
    guideZones,
    abCompareRef,
    isPlaying,
  };

  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const rect = container.getBoundingClientRect();
      const cssW = Math.max(300, Math.floor(rect.width));
      const cssH = Math.max(210, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const p = propsRef.current;
      const refPatch = REFERENCE_PRO_PATCHES[p.channelId];
      const activeHpfEn = p.abCompareRef ? refPatch.hpfEnabled : p.hpfEnabled;
      const activeHpfFreq = p.abCompareRef ? refPatch.hpfFreq : p.hpfFreq;
      const activeEqEn = p.abCompareRef ? refPatch.eqEnabled : p.eqEnabled;
      const activeBands = p.abCompareRef ? refPatch.eqBands : p.bands;

      const padL = 38;
      const padR = 14;
      const padT = 18;
      const padB = 26;
      const plotW = cssW - padL - padR;
      const plotH = cssH - padT - padB;

      const freqToX = (hz: number) => padL + freqToNormalizedLog(hz, 20, 20000) * plotW;
      const dbToY = (db: number) => padT + ((18 - clamp(db, -18, 18)) / 36) * plotH;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = '#0A0B0E';
      ctx.fillRect(0, 0, cssW, cssH);

      // Guide Mode frequency zones (if active)
      if (p.guideMode) {
        for (const z of p.guideZones) {
          const x1 = freqToX(z.fromHz);
          const x2 = freqToX(z.toHz);
          const color =
            z.action === 'hpf'
              ? 'rgba(239, 68, 68, 0.14)'
              : z.action === 'cut'
                ? 'rgba(245, 158, 11, 0.14)'
                : z.action === 'boost'
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'rgba(6, 182, 212, 0.14)';
          const stroke =
            z.action === 'hpf'
              ? '#EF4444'
              : z.action === 'cut'
                ? '#F59E0B'
                : z.action === 'boost'
                  ? '#10B981'
                  : '#06B6D4';

          ctx.fillStyle = color;
          ctx.fillRect(x1, padT, Math.max(4, x2 - x1), plotH);
          ctx.fillStyle = stroke;
          ctx.fillRect(x1, padT, Math.max(4, x2 - x1), 2);

          ctx.fillStyle = '#E5E9F0';
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(z.label, (x1 + x2) / 2, padT + 13);
        }
      }

      // Grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 1;
      for (const f of FREQ_GRID) {
        const x = freqToX(f);
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();

        ctx.fillStyle = '#737E91';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x, cssH - 8);
      }

      for (const db of DB_GRID) {
        const y = dbToY(db);
        ctx.strokeStyle = db === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();

        ctx.fillStyle = '#737E91';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${db > 0 ? '+' : ''}${db}`, padL - 6, y + 3);
      }

      // Live FFT Spectrum Analyzer (RTA)
      const hasRta = p.isPlaying && engine.getChannelRtaData(p.channelId, fftBufRef.current);
      if (hasRta) {
        const sr = engine.getSampleRate();
        const binCount = fftBufRef.current.length;
        ctx.beginPath();
        ctx.moveTo(padL, padT + plotH);

        const samples = 96;
        for (let i = 0; i <= samples; i++) {
          const norm = i / samples;
          const hz = normalizedLogToFreq(norm, 20, 20000);
          const bin = clamp(Math.round((hz / (sr / 2)) * binCount), 1, binCount - 1);
          const dbVal = fftBufRef.current[bin]; // approx -100 to -10 dB
          const rtaNorm = clamp((dbVal + 96) / 76, 0, 1);
          const x = padL + norm * plotW;
          const y = padT + plotH - rtaNorm * plotH;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(padL + plotW, padT + plotH);
        ctx.closePath();
        ctx.fillStyle = 'rgba(6, 182, 212, 0.18)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Reference curve overlay (dashed when Guide Mode is on)
      if (p.guideMode && !p.abCompareRef) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const hz = normalizedLogToFreq(i / 120, 20, 20000);
          const db = computeCompositeEqResponseDb(
            hz,
            refPatch.hpfEnabled,
            refPatch.hpfFreq,
            refPatch.eqEnabled,
            refPatch.eqBands
          );
          const x = padL + (i / 120) * plotW;
          const y = dbToY(db);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Main Composite EQ Curve
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const hz = normalizedLogToFreq(i / 140, 20, 20000);
        const db = computeCompositeEqResponseDb(
          hz,
          activeHpfEn,
          activeHpfFreq,
          activeEqEn,
          activeBands
        );
        const x = padL + (i / 140) * plotW;
        const y = dbToY(db);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = p.abCompareRef ? '#10B981' : '#FF5722';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Band Control Handles
      if (!p.abCompareRef) {
        activeBands.forEach((b, idx) => {
          const bx = freqToX(b.freq);
          const by = dbToY(activeEqEn ? b.gain : 0);
          const color = BAND_COLORS[idx % BAND_COLORS.length];

          ctx.beginPath();
          ctx.arc(bx, by, dragBandRef.current === idx ? 8 : 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#0A0B0E';
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#F1F3F5';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(idx + 1), bx, by + 3);
        });
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [engine]);

  const pointerToFreqDb = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const padL = 38;
    const padR = 14;
    const padT = 18;
    const padB = 26;
    const plotW = rect.width - padL - padR;
    const plotH = rect.height - padT - padB;
    const normX = clamp((clientX - rect.left - padL) / plotW, 0, 1);
    const normY = clamp((clientY - rect.top - padT) / plotH, 0, 1);
    const freq = Math.round(normalizedLogToFreq(normX, 20, 20000));
    const gain = Math.round((18 - normY * 36) * 2) / 2;
    return { freq: clamp(freq, 25, 16000), gain: clamp(gain, -15, 15) };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (abCompareRef) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const padL = 38;
    const padR = 14;
    const padT = 18;
    const padB = 26;
    const plotW = rect.width - padL - padR;
    const plotH = rect.height - padT - padB;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    for (let i = 0; i < bands.length; i++) {
      const bx = padL + freqToNormalizedLog(bands[i].freq, 20, 20000) * plotW;
      const by = padT + ((18 - clamp(bands[i].gain, -18, 18)) / 36) * plotH;
      if (Math.hypot(px - bx, py - by) <= 18) {
        dragBandRef.current = i;
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragBandRef.current === null || abCompareRef) return;
    const pos = pointerToFreqDb(e.clientX, e.clientY);
    if (pos) {
      onUpdateBand(dragBandRef.current, { freq: pos.freq, gain: pos.gain });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragBandRef.current !== null) {
      dragBandRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-[220px] w-full overflow-hidden rounded border border-[#262B36] bg-[#0A0B0E]"
    >
      <canvas
        ref={canvasRef}
        data-testid="eq-rta-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="block h-full w-full cursor-crosshair touch-none"
      />
    </div>
  );
}
