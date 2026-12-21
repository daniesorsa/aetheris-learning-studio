import { useMemo } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import type { AudioLabState, SubConfig, VenueId } from '../../types/audio';
import {
  VENUE_PRESETS,
  computeListenerAcousticResponse,
} from '../../audio/acousticsMath';
import { StageCanvas } from './StageCanvas';
import { InfoTip } from '../ui/InfoTip';

interface StageAcousticModuleProps {
  state: AudioLabState;
  onSetVenue: (venueId: VenueId) => void;
  onSetSubConfig: (config: SubConfig) => void;
  onSetDelayTowerMs: (ms: number) => void;
  onUpdateStageSettings: (
    patch: Partial<
      Pick<AudioLabState['stage'], 'showWavefronts' | 'showHeatmap' | 'inspectFreqHz' | 'haasOffsetMs'>
    >
  ) => void;
  onMoveElement: (id: string, x: number, y: number) => void;
  onToggleElement: (id: string) => void;
  onResetLayout: () => void;
  onGoToDelayMatrix: () => void;
}

const VENUE_IDS: VenueId[] = ['church', 'club', 'theater', 'outdoor', 'gym'];

const SUB_CONFIGS: Array<{ id: SubConfig; label: string; desc: string }> = [
  {
    id: 'lr',
    label: 'L / R Separados',
    desc: 'Genera lóbulos de interferencia ("power alley" al centro y cancelaciones laterales a 63–100 Hz).',
  },
  {
    id: 'mono_center',
    label: 'Centro Mono',
    desc: 'Elimina el filtrado peine lateral logrando cobertura pareja de graves en toda la sala.',
  },
  {
    id: 'cardioid_endfire',
    label: 'Cardioide / End-Fire',
    desc: 'Par trasero invertido y retardado: cancela ~13.5 dB de graves sobre el escenario y suma hacia el público.',
  },
];

const FREQ_PRESETS = [
  { hz: 63, label: '63 Hz (Sub)' },
  { hz: 125, label: '125 Hz (Low)' },
  { hz: 500, label: '500 Hz (Mid)' },
  { hz: 1000, label: '1 kHz (Comb)' },
  { hz: 2500, label: '2.5 kHz' },
];

export function StageAcousticModule({
  state,
  onSetVenue,
  onSetSubConfig,
  onSetDelayTowerMs,
  onUpdateStageSettings,
  onMoveElement,
  onToggleElement,
  onResetLayout,
  onGoToDelayMatrix,
}: StageAcousticModuleProps) {
  const { stage } = state;
  const venue = VENUE_PRESETS[stage.venueId];

  const ac = useMemo(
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

  const statusTone =
    ac.delayStatus === 'haas' || ac.delayStatus === 'aligned'
      ? 'text-[#10B981]'
      : ac.delayStatus === 'ahead_of_towers'
        ? 'text-[#06B6D4]'
        : 'text-[#F59E0B]';

  const statusGlyph =
    ac.delayStatus === 'haas' || ac.delayStatus === 'aligned'
      ? '●'
      : ac.delayStatus === 'ahead_of_towers'
        ? '◆'
        : '▲';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Primary Stage (7 cols on desktop): Interactive Canvas + Venue Acoustic Guide */}
      <div className="flex flex-col gap-4 lg:col-span-7 xl:col-span-8">
        <StageCanvas
          stage={stage}
          isPlaying={state.isPlaying}
          onMoveElement={onMoveElement}
        />

        {/* Bottom Visualization Controls + Venue Acoustic Tips */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Wave & Heatmap Inspection Card */}
          <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[#F1F3F5] whitespace-nowrap">
                  Inspección de Ondas y Fase
                </h2>
                <InfoTip
                  title="Mapa de Interferencia (Comb Filtering)"
                  content="Al inspeccionar 63 Hz verás la interacción de los subwoofers (como el Power Alley en L/R o la cancelación trasera en Cardioide). A 1 kHz observarás las zonas de filtrado peine entre los Mains y las Torres de Delay."
                />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStageSettings({ showWavefronts: !stage.showWavefronts })}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    stage.showWavefronts
                      ? 'bg-[#06B6D4]/20 text-[#22D3EE] border border-[#06B6D4]/50'
                      : 'bg-[#181B23] text-[#8B95A5] border border-[#262B36] hover:text-white'
                  }`}
                >
                  Ondas 343 m/s
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStageSettings({ showHeatmap: !stage.showHeatmap })}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    stage.showHeatmap
                      ? 'bg-[#FF5722]/20 text-[#FF8A65] border border-[#FF5722]/50'
                      : 'bg-[#181B23] text-[#8B95A5] border border-[#262B36] hover:text-white'
                  }`}
                >
                  Mapa SPL/Fase
                </button>
              </div>
            </div>

            <div className="mb-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="inspect-freq-slider" className="text-[#9AA4B2]">
                  Frecuencia de inspección acústica
                </label>
                <span className="font-mono font-semibold text-[#F1F3F5] tabular-nums">
                  {stage.inspectFreqHz} Hz
                </span>
              </div>
              <input
                id="inspect-freq-slider"
                type="range"
                min={40}
                max={4000}
                step={1}
                value={stage.inspectFreqHz}
                onChange={(e) =>
                  onUpdateStageSettings({ inspectFreqHz: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FREQ_PRESETS.map((p) => (
                <button
                  key={p.hz}
                  type="button"
                  onClick={() => onUpdateStageSettings({ inspectFreqHz: p.hz })}
                  className={`rounded px-2 py-1 text-[11px] font-mono transition-colors ${
                    stage.inspectFreqHz === p.hz
                      ? 'bg-[#F1F3F5] text-[#0A0B0E] font-semibold'
                      : 'bg-[#181B23] text-[#9AA4B2] border border-[#262B36] hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          {/* Venue Acoustic Strategy Card */}
          <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
            <div className="mb-2 flex items-start justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#F1F3F5]">
                Diagnóstico: {venue.name}
              </h2>
              <span className="text-xs font-mono text-[#F59E0B] tabular-nums whitespace-nowrap shrink-0">
                RT60 {venue.rt60Sec.toFixed(2)} s
              </span>
            </div>
            <p className="mb-2.5 text-xs text-[#8B95A5]">
              Reflexión de paredes: {Math.round(venue.wallReflection * 100)}% · Profundidad tarima:{' '}
              {venue.stageDepthM} m
            </p>
            <ul className="space-y-1.5 text-xs leading-relaxed text-[#C8D0DC]">
              {venue.advice.map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-0.5 font-mono text-[10px] text-[#FF5722]">0{i + 1}</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Right Control & Physics Deck (5 cols on desktop) */}
      <div className="flex flex-col gap-4 lg:col-span-5 xl:col-span-4">
        {/* 1. Venue Selector */}
        <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#F1F3F5]">Selector de Recinto</h2>
              <InfoTip
                title="Acústica del Recinto (RT60)"
                content="Cada recinto modifica las dimensiones en metros, las reflexiones tempranas de paredes y el tiempo de reverberación RT60 que escuchas en tiempo real cuando monitoreas el bus FOH Público."
                align="right"
              />
            </div>
            <button
              type="button"
              onClick={onResetLayout}
              className="inline-flex items-center gap-1.5 rounded border border-[#262B36] bg-[#181B23] px-2.5 py-1 text-xs text-[#B4BDCB] hover:border-[#3B4254] hover:text-white transition-colors"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reiniciar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {VENUE_IDS.map((vid) => {
              const v = VENUE_PRESETS[vid];
              const active = stage.venueId === vid;
              return (
                <button
                  key={vid}
                  type="button"
                  onClick={() => onSetVenue(vid)}
                  className={`flex items-center justify-between rounded border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-[#FF5722] bg-[#FF5722]/12 text-[#F1F3F5]'
                      : 'border-[#262B36] bg-[#161922] text-[#B4BDCB] hover:border-[#3B4254] hover:text-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{v.name}</div>
                    <div className="text-[11px] text-[#8B95A5] truncate">{v.subtitle}</div>
                  </div>
                  <span className="ml-2 shrink-0 font-mono text-[11px] text-[#9AA4B2] tabular-nums">
                    {v.widthM}×{v.lengthM}m
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Subwoofer Array Configuration */}
        <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#F1F3F5]">Arreglo de Subwoofers</h2>
              <InfoTip
                title="Control Direccional de Graves"
                content="Los graves (<120 Hz) son omnidireccionales. Separar subs en L/R crea cancelaciones de fase ('power alley'). Un arreglo Cardioide/End-Fire invierte la polaridad y aplica retardo físico al sub trasero para limpiar el escenario."
                align="right"
              />
            </div>
            <span className="font-mono text-[11px] text-[#A855F7] tabular-nums">
              Bleed Tarima: {ac.subStageBleedDb.toFixed(1)} dB
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            {SUB_CONFIGS.map((cfg) => (
              <button
                key={cfg.id}
                type="button"
                onClick={() => onSetSubConfig(cfg.id)}
                className={`rounded border px-2 py-2 text-center text-xs font-medium transition-colors ${
                  stage.subConfig === cfg.id
                    ? 'border-[#A855F7] bg-[#A855F7]/20 text-white'
                    : 'border-[#262B36] bg-[#161922] text-[#9AA4B2] hover:text-white'
                }`}
              >
                {cfg.label}
              </button>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-[#9AA4B2]">
            {SUB_CONFIGS.find((c) => c.id === stage.subConfig)?.desc}
          </p>
        </section>

        {/* 3. Delay Alignment Calculator & Lab */}
        <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#F1F3F5]">
                Laboratorio de Delay (Alineación)
              </h2>
              <InfoTip
                title="Fórmula de Alineación y Efecto Haas"
                content="Δt = (Δd / 343) × 1000 ms. Si las torres de delay suenan sin retardo, el sonido llega antes al público trasero que el PA Principal y se escucha un eco. Sumar +8 a +12 ms extra (Efecto Haas) hace que el cerebro localice la fuente en el escenario."
                align="right"
              />
            </div>
            <button
              type="button"
              onClick={onGoToDelayMatrix}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#06B6D4] hover:underline whitespace-nowrap"
            >
              <Sliders className="h-3 w-3" aria-hidden="true" />
              Ver Matriz
            </button>
          </div>

          {/* Live Formula Breakdown */}
          <div className="mb-3 rounded border border-[#262B36] bg-[#0D1017] p-3 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between text-[#8B95A5]">
              <span>Δd (Main → Torre)</span>
              <span className="text-[#F1F3F5]">{ac.mainToTowerDistanceM.toFixed(2)} m</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[#8B95A5]">
              <span>Δt = (Δd / 343) × 1000</span>
              <span className="text-[#06B6D4] font-semibold">
                {ac.recommendedDelayMs.toFixed(1)} ms
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[#8B95A5]">
              <span>Objetivo Efecto Haas (+10 ms)</span>
              <span className="text-[#10B981] font-semibold">
                {ac.recommendedHaasMs.toFixed(1)} ms
              </span>
            </div>
          </div>

          {/* Manual Delay Slider (synced with Matrix) */}
          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label htmlFor="delay-tower-slider" className="text-[#9AA4B2]">
                Retardo aplicado en Torres Delay
              </label>
              <span className="font-mono text-sm font-bold text-[#FF5722] tabular-nums">
                {stage.delayTowerMs.toFixed(1)} ms
              </span>
            </div>
            <input
              id="delay-tower-slider"
              type="range"
              min={0}
              max={150}
              step={0.5}
              value={stage.delayTowerMs}
              onChange={(e) => onSetDelayTowerMs(Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>

          <div className="mb-3 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onSetDelayTowerMs(0)}
              className="rounded border border-[#262B36] bg-[#181B23] px-2 py-1.5 text-[11px] font-mono text-[#B4BDCB] hover:border-[#F59E0B] hover:text-white transition-colors"
            >
              0 ms (Eco)
            </button>
            <button
              type="button"
              onClick={() => onSetDelayTowerMs(ac.recommendedDelayMs)}
              className="rounded border border-[#262B36] bg-[#181B23] px-2 py-1.5 text-[11px] font-mono text-[#22D3EE] hover:border-[#06B6D4] hover:text-white transition-colors"
            >
              Exacto ({ac.recommendedDelayMs.toFixed(0)}ms)
            </button>
            <button
              type="button"
              onClick={() => onSetDelayTowerMs(ac.recommendedHaasMs)}
              className="rounded border border-[#10B981]/50 bg-[#10B981]/15 px-2 py-1.5 text-[11px] font-mono text-[#34D399] hover:bg-[#10B981]/25 transition-colors"
            >
              Haas (+10ms)
            </button>
          </div>

          {/* Real-time status text with glyph (never hue-only) */}
          <div className={`rounded border border-[#262B36] bg-[#0D1017] px-3 py-2 text-xs ${statusTone}`}>
            <span className="mr-1.5 font-mono" aria-hidden="true">
              {statusGlyph}
            </span>
            <span>{ac.statusMessage}</span>
          </div>
        </section>

        {/* 4. Active Speaker Toggles */}
        <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
          <h2 className="mb-2.5 text-sm font-semibold text-[#F1F3F5]">
            Cajas Acústicas Activas
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {stage.elements
              .filter((e) => e.kind !== 'listener')
              .map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => onToggleElement(el.id)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-mono transition-colors ${
                    el.enabled
                      ? 'border-[#343B4B] bg-[#1C202B] text-[#F1F3F5]'
                      : 'border-[#222631] bg-[#0E1015] text-[#5B6475] line-through'
                  }`}
                >
                  {el.shortLabel}
                </button>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}
