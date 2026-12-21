import { useEffect, useRef } from 'react';
import { clamp, computeCompressorTransfer } from '../../audio/acousticsMath';

interface CompressorCanvasProps {
  enabled: boolean;
  thresholdDb: number;
  ratio: number;
  makeupDb: number;
  inputLevelDb: number;
}

export function CompressorCanvas({
  enabled,
  thresholdDb,
  ratio,
  makeupDb,
  inputLevelDb,
}: CompressorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cssW = 240;
    const cssH = 200;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const padL = 30;
    const padR = 12;
    const padT = 12;
    const padB = 24;
    const w = cssW - padL - padR;
    const h = cssH - padT - padB;

    const toX = (db: number) => padL + ((clamp(db, -60, 0) + 60) / 60) * w;
    const toY = (db: number) => padT + ((0 - clamp(db, -60, 0)) / 60) * h;

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#0A0B0E';
    ctx.fillRect(0, 0, cssW, cssH);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    for (const db of [-48, -36, -24, -12, 0]) {
      const gx = toX(db);
      const gy = toY(db);
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + w, gy);
      ctx.stroke();

      ctx.fillStyle = '#6B768A';
      ctx.font = '500 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(db), gx, cssH - 8);
      ctx.textAlign = 'right';
      ctx.fillText(String(db), padL - 4, gy + 3);
    }

    // 1:1 Reference diagonal
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(toX(-60), toY(-60));
    ctx.lineTo(toX(0), toY(0));
    ctx.stroke();
    ctx.restore();

    // Threshold vertical guide
    const tx = toX(thresholdDb);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.beginPath();
    ctx.moveTo(tx, padT);
    ctx.lineTo(tx, padT + h);
    ctx.stroke();

    // Transfer curve
    ctx.beginPath();
    for (let db = -60; db <= 0; db += 1) {
      const { outputDb } = computeCompressorTransfer(db, thresholdDb, ratio, makeupDb, enabled);
      const x = toX(db);
      const y = toY(outputDb);
      if (db === -60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = enabled ? '#FF5722' : '#4B5563';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Live operating point dot
    const live = computeCompressorTransfer(inputLevelDb, thresholdDb, ratio, makeupDb, enabled);
    const lx = toX(inputLevelDb);
    const ly = toY(live.outputDb);
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = live.gainReductionDb > 0.5 ? '#F59E0B' : '#10B981';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }, [enabled, thresholdDb, ratio, makeupDb, inputLevelDb]);

  return (
    <div className="flex flex-col items-center rounded border border-[#262B36] bg-[#0A0B0E] p-2">
      <div className="mb-1 flex w-full items-center justify-between px-1 text-[10px] font-mono text-[#8B95A5]">
        <span>Curva de Transferencia (In / Out dBFS)</span>
        <span>{enabled ? `${ratio}:1` : 'BYPASS'}</span>
      </div>
      <canvas
        ref={canvasRef}
        data-testid="compressor-transfer-canvas"
        className="h-[200px] w-[240px]"
      />
    </div>
  );
}
