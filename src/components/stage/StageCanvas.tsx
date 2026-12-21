import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageElement, StageState } from '../../types/audio';
import {
  SPEED_OF_SOUND_MS,
  VENUE_PRESETS,
  computeListenerAcousticResponse,
  computeWaveFieldSample,
  distance2D,
  getEffectiveSubPositions,
} from '../../audio/acousticsMath';

interface StageCanvasProps {
  stage: StageState;
  isPlaying: boolean;
  onMoveElement: (id: string, x: number, y: number) => void;
}

function splToRgba(normalized: number, interferenceDepth: number): [number, number, number, number] {
  // Deep phase null -> dark indigo; nominal -> calibration cyan; hot summation -> orange/amber
  if (interferenceDepth > 0.62 && normalized < 0.48) {
    return [30, 41, 88, 175];
  }
  if (normalized < 0.35) {
    const t = normalized / 0.35;
    return [
      Math.round(12 + t * 8),
      Math.round(24 + t * 62),
      Math.round(48 + t * 88),
      155,
    ];
  }
  if (normalized < 0.72) {
    const t = (normalized - 0.35) / 0.37;
    return [
      Math.round(20 + t * 215),
      Math.round(86 + t * 92),
      Math.round(136 - t * 102),
      165,
    ];
  }
  const t = Math.min(1, (normalized - 0.72) / 0.28);
  return [
    Math.round(235 + t * 20),
    Math.round(178 - t * 92),
    Math.round(34 - t * 10),
    190,
  ];
}

export function StageCanvas({ stage, isPlaying, onMoveElement }: StageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heatmapRef = useRef<HTMLCanvasElement | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const animTimeRef = useRef(0);
  const stageRef = useRef(stage);
  const isPlayingRef = useRef(isPlaying);
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);

  stageRef.current = stage;
  isPlayingRef.current = isPlaying;

  const venue = VENUE_PRESETS[stage.venueId];

  const acousticInfo = useMemo(
    () =>
      computeListenerAcousticResponse(
        stage.elements,
        venue,
        stage.subConfig,
        stage.delayTowerMs,
        stage.haasOffsetMs
      ),
    [stage.elements, venue, stage.subConfig, stage.delayTowerMs, stage.haasOffsetMs]
  );

  // Precompute SPL / Phase interference heatmap onto offscreen canvas whenever geometry/freq changes
  useEffect(() => {
    if (!stage.showHeatmap) {
      heatmapRef.current = null;
      return;
    }
    const cols = 64;
    const rows = 84;
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const octx = off.getContext('2d');
    if (!octx) return;

    const img = octx.createImageData(cols, rows);
    for (let r = 0; r < rows; r++) {
      const yM = ((r + 0.5) / rows) * venue.lengthM;
      for (let c = 0; c < cols; c++) {
        const xM = ((c + 0.5) / cols) * venue.widthM;
        const sample = computeWaveFieldSample(
          xM,
          yM,
          stage.elements,
          venue,
          stage.subConfig,
          stage.inspectFreqHz,
          stage.delayTowerMs
        );
        const [red, grn, blu, alpha] = splToRgba(sample.normalized, sample.interferenceDepth);
        const idx = (r * cols + c) * 4;
        img.data[idx] = red;
        img.data[idx + 1] = grn;
        img.data[idx + 2] = blu;
        img.data[idx + 3] = alpha;
      }
    }
    octx.putImageData(img, 0, 0);
    heatmapRef.current = off;
  }, [
    stage.showHeatmap,
    stage.elements,
    stage.subConfig,
    stage.inspectFreqHz,
    stage.delayTowerMs,
    venue,
  ]);

  // Helper: map meters <-> canvas CSS pixels
  const getTransform = (cssW: number, cssH: number) => {
    const padX = 44;
    const padY = 34;
    const availW = Math.max(100, cssW - padX * 2);
    const availH = Math.max(100, cssH - padY * 2);
    const scale = Math.min(availW / venue.widthM, availH / venue.lengthM);
    const roomPxW = venue.widthM * scale;
    const roomPxH = venue.lengthM * scale;
    const originX = (cssW - roomPxW) / 2;
    const originY = (cssH - roomPxH) / 2;
    return { scale, originX, originY, roomPxW, roomPxH };
  };

  // Render loop for animated 343 m/s wavefronts and crisp technical geometry
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const st = stageRef.current;
      const v = VENUE_PRESETS[st.venueId];

      // Advance wave clock (continuous subtle propagation, slightly faster when playing audio)
      if (st.showWavefronts) {
        animTimeRef.current += dt * (isPlayingRef.current ? 1.0 : 0.45);
      }

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const rect = container.getBoundingClientRect();
      const cssW = Math.max(320, Math.floor(rect.width));
      const cssH = Math.max(460, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = '#0A0B0E';
      ctx.fillRect(0, 0, cssW, cssH);

      const padX = 44;
      const padY = 34;
      const scale = Math.min((cssW - padX * 2) / v.widthM, (cssH - padY * 2) / v.lengthM);
      const roomPxW = v.widthM * scale;
      const roomPxH = v.lengthM * scale;
      const originX = (cssW - roomPxW) / 2;
      const originY = (cssH - roomPxH) / 2;

      const toX = (xm: number) => originX + xm * scale;
      const toY = (ym: number) => originY + ym * scale;

      // Room interior base
      ctx.fillStyle = '#10131A';
      ctx.fillRect(originX, originY, roomPxW, roomPxH);

      // Clip interior for heatmap & waves
      ctx.save();
      ctx.beginPath();
      ctx.rect(originX, originY, roomPxW, roomPxH);
      ctx.clip();

      // 1. SPL / Phase Interference Heatmap
      if (st.showHeatmap && heatmapRef.current) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(heatmapRef.current, originX, originY, roomPxW, roomPxH);
      }

      // 2. Stage deck zone (top region y = 0..stageDepthM)
      const stagePxH = v.stageDepthM * scale;
      ctx.fillStyle = 'rgba(20, 24, 34, 0.72)';
      ctx.fillRect(originX, originY, roomPxW, stagePxH);
      ctx.strokeStyle = '#384152';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(originX, originY + stagePxH);
      ctx.lineTo(originX + roomPxW, originY + stagePxH);
      ctx.stroke();

      ctx.fillStyle = '#8B95A5';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText('ESCENARIO / TARIMA', originX + 10, originY + 16);

      // 3. Metric grid (every 2m)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      const stepM = v.widthM > 26 ? 4 : 2;
      for (let xm = stepM; xm < v.widthM; xm += stepM) {
        const px = toX(xm);
        ctx.beginPath();
        ctx.moveTo(px, originY);
        ctx.lineTo(px, originY + roomPxH);
        ctx.stroke();
      }
      for (let ym = stepM; ym < v.lengthM; ym += stepM) {
        const py = toY(ym);
        ctx.beginPath();
        ctx.moveTo(originX, py);
        ctx.lineTo(originX + roomPxW, py);
        ctx.stroke();
      }

      // 4. Animated physical wavefront rings (c = 343 m/s visually scaled cleanly)
      if (st.showWavefronts) {
        // Real sound travels 343 m/s; visual slow-motion 1:25 (13.7 m/s) preserves exact relative delay ratios!
        const visualSpeedMps = SPEED_OF_SOUND_MS / 25;
        const pulsePeriodSec = 0.85;
        const maxRadiusM = Math.hypot(v.widthM, v.lengthM);

        const drawRings = (
          sx: number,
          sy: number,
          colorRgb: string,
          delayMs: number,
          directionalForward: boolean,
          maxR: number
        ) => {
          const delaySecVisual = (delayMs / 1000) * 25;
          for (let k = 0; k < 5; k++) {
            const age = (animTimeRef.current - delaySecVisual + k * pulsePeriodSec) % (pulsePeriodSec * 5);
            const posAge = age < 0 ? age + pulsePeriodSec * 5 : age;
            const rM = posAge * visualSpeedMps;
            if (rM <= 0.3 || rM > maxR) continue;
            const alpha = Math.max(0, 1 - rM / maxR) * 0.55;
            ctx.strokeStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            if (directionalForward) {
              ctx.arc(toX(sx), toY(sy), rM * scale, Math.PI * 0.08, Math.PI * 0.92);
            } else {
              ctx.arc(toX(sx), toY(sy), rM * scale, 0, Math.PI * 2);
            }
            ctx.stroke();
          }
        };

        for (const el of st.elements) {
          if (!el.enabled) continue;
          if (el.kind === 'main_l' || el.kind === 'main_r') {
            drawRings(el.x, el.y, '6, 182, 212', 0, true, maxRadiusM * 0.85);
          } else if (el.kind === 'delay_l' || el.kind === 'delay_r') {
            drawRings(el.x, el.y, '255, 87, 34', st.delayTowerMs, true, maxRadiusM * 0.55);
          } else if (el.kind === 'front_fill') {
            drawRings(el.x, el.y, '16, 185, 129', 0, true, 9);
          }
        }

        // Subwoofers wave visualization
        const effectiveSubs = getEffectiveSubPositions(st.elements, st.subConfig, v);
        effectiveSubs.forEach((sub) => {
          drawRings(
            sub.x,
            sub.y,
            sub.polarity < 0 ? '245, 158, 11' : '168, 85, 247',
            sub.delaySec * 1000,
            false,
            maxRadiusM * 0.6
          );
        });
      }

      // 5. Distance & alignment measurement lines to Listener
      const listener = st.elements.find((e) => e.kind === 'listener');
      const mainL = st.elements.find((e) => e.kind === 'main_l' && e.enabled);
      const delayL = st.elements.find((e) => e.kind === 'delay_l' && e.enabled);

      if (listener && mainL) {
        const dMain = distance2D(mainL, listener);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(toX(mainL.x), toY(mainL.y));
        ctx.lineTo(toX(listener.x), toY(listener.y));
        ctx.stroke();
        ctx.restore();

        const mx = (toX(mainL.x) + toX(listener.x)) / 2;
        const my = (toY(mainL.y) + toY(listener.y)) / 2;
        ctx.fillStyle = '#0A0B0E';
        ctx.fillRect(mx - 34, my - 9, 68, 16);
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - 34, my - 9, 68, 16);
        ctx.fillStyle = '#E0F7FA';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${dMain.toFixed(1)}m`, mx, my + 3);
      }

      if (mainL && delayL) {
        const dTower = distance2D(mainL, delayL);
        const dtMs = (dTower / SPEED_OF_SOUND_MS) * 1000;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(255, 87, 34, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(toX(mainL.x), toY(mainL.y));
        ctx.lineTo(toX(delayL.x), toY(delayL.y));
        ctx.stroke();
        ctx.restore();

        const tx = toX(mainL.x) - 4;
        const ty = (toY(mainL.y) + toY(delayL.y)) / 2;
        ctx.fillStyle = '#0A0B0E';
        ctx.fillRect(tx - 44, ty - 10, 88, 18);
        ctx.strokeStyle = '#FF5722';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx - 44, ty - 10, 88, 18);
        ctx.fillStyle = '#FFAB91';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`Δ${dTower.toFixed(1)}m·${dtMs.toFixed(0)}ms`, tx, ty + 3);
      }

      ctx.restore(); // End room clip

      // 6. Venue Boundary Walls (dashed for outdoor, thick bright border for reflective halls)
      ctx.save();
      if (v.wallReflection < 0.1) {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = '#384152';
        ctx.lineWidth = 1.5;
      } else {
        ctx.strokeStyle = v.wallReflection > 0.65 ? '#F59E0B' : '#4B5563';
        ctx.lineWidth = v.wallReflection > 0.65 ? 2.5 : 1.5;
      }
      ctx.strokeRect(originX, originY, roomPxW, roomPxH);
      ctx.restore();

      // Axis meter ticks
      ctx.fillStyle = '#8B95A5';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let xm = 0; xm <= v.widthM; xm += stepM) {
        ctx.fillText(`${xm}m`, toX(xm), originY - 10);
      }
      ctx.textAlign = 'right';
      for (let ym = 0; ym <= v.lengthM; ym += stepM) {
        ctx.fillText(`${ym}m`, originX - 8, toY(ym) + 3);
      }

      // 7. Draggable Acoustic Elements
      for (const el of st.elements) {
        // Hide individual L/R sub icons if merged into center/cardioid (draw unified array icon instead)
        if (
          (el.kind === 'sub_l' || el.kind === 'sub_r') &&
          st.subConfig !== 'lr'
        ) {
          continue;
        }
        drawStageElement(ctx, el, toX(el.x), toY(el.y), dragIdRef.current === el.id);
      }

      // Draw unified Center Mono or Cardioid/End-Fire Sub array emblem when active
      if (st.subConfig !== 'lr') {
        const subs = getEffectiveSubPositions(st.elements, st.subConfig, v);
        subs.forEach((s, idx) => {
          const px = toX(s.x);
          const py = toY(s.y);
          ctx.fillStyle = s.polarity < 0 ? '#F59E0B' : '#A855F7';
          ctx.strokeStyle = '#0A0B0E';
          ctx.lineWidth = 1.5;
          ctx.fillRect(px - 10, py - 7, 20, 14);
          ctx.strokeRect(px - 10, py - 7, 20, 14);
          ctx.fillStyle = '#0A0B0E';
          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(s.polarity < 0 ? 'Ø-' : idx === 0 ? 'SUB' : 'SUB', px, py + 3);
        });
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const hitTestElement = (clientX: number, clientY: number): StageElement | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const { scale, originX, originY } = getTransform(rect.width, rect.height);

    // Prioritize listener on top
    const ordered = [...stage.elements].sort((a, b) =>
      a.kind === 'listener' ? -1 : b.kind === 'listener' ? 1 : 0
    );

    for (const el of ordered) {
      if ((el.kind === 'sub_l' || el.kind === 'sub_r') && stage.subConfig !== 'lr') continue;
      const ex = originX + el.x * scale;
      const ey = originY + el.y * scale;
      if (Math.hypot(px - ex, py - ey) <= 22) {
        return el;
      }
    }
    return null;
  };

  const clientToMeters = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const { scale, originX, originY } = getTransform(rect.width, rect.height);
    const xm = (px - originX) / scale;
    const ym = (py - originY) / scale;
    return { x: xm, y: ym };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = hitTestElement(e.clientX, e.clientY);
    if (hit) {
      dragIdRef.current = hit.id;
      setActiveDragLabel(hit.label);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const meters = clientToMeters(e.clientX, e.clientY);
    if (meters && meters.x >= 0 && meters.x <= venue.widthM && meters.y >= 0 && meters.y <= venue.lengthM) {
      setHoverCoord({ x: Math.round(meters.x * 10) / 10, y: Math.round(meters.y * 10) / 10 });
    } else {
      setHoverCoord(null);
    }

    if (dragIdRef.current && meters) {
      onMoveElement(dragIdRef.current, meters.x, meters.y);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragIdRef.current) {
      dragIdRef.current = null;
      setActiveDragLabel(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div className="flex flex-col rounded-md border border-[#262B36] bg-[#12141A] overflow-hidden">
      {/* Canvas top telemetry strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262B36] px-4 py-2.5 bg-[#141720]">
        <div className="flex items-center gap-3 text-xs text-[#B4BDCB]">
          <span className="font-semibold text-[#F1F3F5]">Plano Acústico 2D</span>
          <span aria-hidden="true" className="text-[#4B5563]">·</span>
          <span className="font-mono tabular-nums">
            {venue.widthM} m × {venue.lengthM} m
          </span>
          <span aria-hidden="true" className="text-[#4B5563]">·</span>
          <span className="font-mono tabular-nums">
            λ({stage.inspectFreqHz} Hz) = {(SPEED_OF_SOUND_MS / stage.inspectFreqHz).toFixed(2)} m
          </span>
        </div>
        <div className="flex items-center gap-4 text-[11px] font-mono text-[#8B95A5] tabular-nums">
          {activeDragLabel ? (
            <span className="text-[#FF5722]">Arrastrando: {activeDragLabel}</span>
          ) : hoverCoord ? (
            <span>
              X: {hoverCoord.x.toFixed(1)} m · Y: {hoverCoord.y.toFixed(1)} m
            </span>
          ) : (
            <span>Arrastra parlantes o el oyente FOH</span>
          )}
        </div>
      </div>

      {/* Interactive HTML5 Canvas */}
      <div
        ref={containerRef}
        className="relative h-[540px] w-full select-none bg-[#0A0B0E]"
      >
        <canvas
          ref={canvasRef}
          data-testid="stage-acoustic-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => setHoverCoord(null)}
          className="block h-full w-full cursor-crosshair touch-none"
        />

        {/* Compact Heatmap Color Legend */}
        {stage.showHeatmap && (
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded border border-[#262B36] bg-[#0A0B0E]/90 px-2.5 py-1.5 text-[10px] font-mono text-[#C8D0DC]">
            <span>Nulo / Fase</span>
            <div
              className="h-2 w-24 rounded-xs"
              style={{
                background:
                  'linear-gradient(90deg, #1E2958 0%, #145688 35%, #EBB222 72%, #FF5722 100%)',
              }}
            />
            <span>+SPL Suma</span>
          </div>
        )}

        {/* Listener live acoustic HUD readout */}
        <div className="pointer-events-none absolute bottom-3 right-3 rounded border border-[#262B36] bg-[#0A0B0E]/92 px-3 py-2 text-[11px] font-mono">
          <div className="flex items-center gap-4 text-[#C8D0DC] tabular-nums">
            <span>
              SPL Est.: <strong className="text-[#F1F3F5]">{acousticInfo.estimatedSplDb.toFixed(1)} dB</strong>
            </span>
            <span>
              Pan: <strong className="text-[#06B6D4]">{acousticInfo.stereoPan === 0 ? 'C' : acousticInfo.stereoPan < 0 ? `L${Math.round(Math.abs(acousticInfo.stereoPan) * 100)}` : `R${Math.round(acousticInfo.stereoPan * 100)}`}</strong>
            </span>
            <span>
              Reverb Sala: <strong className="text-[#F59E0B]">{Math.round(acousticInfo.reverbWet * 100)}%</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function drawStageElement(
  ctx: CanvasRenderingContext2D,
  el: StageElement,
  px: number,
  py: number,
  isDragging: boolean
) {
  ctx.save();
  const alpha = el.enabled ? 1 : 0.35;
  ctx.globalAlpha = alpha;

  if (el.kind === 'listener') {
    // High-contrast FOH Listener / Engineer target ring
    ctx.beginPath();
    ctx.arc(px, py, isDragging ? 18 : 15, 0, Math.PI * 2);
    ctx.fillStyle = '#0A0B0E';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#10B981';
    ctx.stroke();

    // Inner headphone arc motif
    ctx.beginPath();
    ctx.arc(px, py, 6, Math.PI, 0);
    ctx.strokeStyle = '#F1F3F5';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#10B981';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OYENTE FOH', px, py + 26);
    ctx.restore();
    return;
  }

  let fill = '#06B6D4';
  if (el.kind === 'sub_l' || el.kind === 'sub_r') fill = '#A855F7';
  else if (el.kind === 'delay_l' || el.kind === 'delay_r') fill = '#FF5722';
  else if (el.kind === 'front_fill') fill = '#10B981';
  else if (el.kind === 'wedge') fill = '#F59E0B';

  // Geometric speaker cabinet icon
  const w = el.kind === 'front_fill' ? 20 : 26;
  const h = el.kind === 'wedge' ? 14 : 18;

  ctx.fillStyle = '#141720';
  ctx.strokeStyle = isDragging ? '#FFFFFF' : fill;
  ctx.lineWidth = isDragging ? 2.5 : 1.8;
  ctx.beginPath();
  ctx.roundRect(px - w / 2, py - h / 2, w, h, 3);
  ctx.fill();
  ctx.stroke();

  // Projection direction tick
  ctx.fillStyle = fill;
  if (el.kind === 'wedge') {
    // Wedge faces back toward performer (-y)
    ctx.fillRect(px - w / 2 + 3, py - h / 2, w - 6, 3);
  } else {
    // PA faces audience (+y)
    ctx.fillRect(px - w / 2 + 3, py + h / 2 - 3, w - 6, 3);
  }

  ctx.fillStyle = '#E5E9F0';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(el.shortLabel, px, py + h / 2 + 12);
  ctx.restore();
}
