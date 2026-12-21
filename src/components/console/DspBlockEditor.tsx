import { useRef } from 'react';
import { Upload, X } from 'lucide-react';
import type {
  AudioLabState,
  BusEqState,
  ChannelId,
  ChannelMeters,
  ChannelState,
  DcaId,
  DcaState,
  EqBand,
  MasterMeters,
  MatrixId,
  MatrixState,
  SubgroupId,
  SubgroupState,
} from '../../types/audio';
import type { LiveBandEngine } from '../../audio/LiveBandEngine';
import { CHANNEL_GUIDE_ZONES } from '../../state/presets';
import { EqRtaCanvas } from './EqRtaCanvas';
import { CompressorCanvas } from './CompressorCanvas';
import { MeterBar } from '../ui/MeterBar';
import { InfoTip } from '../ui/InfoTip';

interface DspBlockEditorProps {
  state: AudioLabState;
  channel: ChannelState;
  channelMeters: ChannelMeters;
  masterMeters: MasterMeters;
  engine: LiveBandEngine;
  onUpdateChannel: (cid: ChannelId, patch: Partial<ChannelState>) => void;
  onUpdateEqBand: (cid: ChannelId, idx: number, patch: Partial<EqBand>) => void;
  onUpdateSend: (cid: ChannelId, key: keyof ChannelState['sends'], val: number) => void;
  onToggleSendMode: (cid: ChannelId, key: keyof ChannelState['sendModes']) => void;
  onUpdateBusEq: (busId: 'foh' | 'iem1' | 'iem2' | 'wedge', patch: Partial<BusEqState>) => void;
  onUpdateSubgroup: (sid: SubgroupId, patch: Partial<SubgroupState>) => void;
  onUpdateDca: (did: DcaId, patch: Partial<DcaState>) => void;
  onUpdateMatrix: (mid: MatrixId, patch: Partial<MatrixState>) => void;
  onSetMasterLimiter: (db: number) => void;
  onSetFxReturn: (fx: 'reverb' | 'delay', db: number) => void;
  onToggleGuideMode: () => void;
  onToggleAbCompare: () => void;
  onApplyReference: () => void;
  onLoadCustomAudio: (cid: ChannelId, file: File) => Promise<boolean>;
  onClearCustomAudio: (cid: ChannelId) => void;
}

const BAND_COLORS = ['#06B6D4', '#F59E0B', '#FF5722', '#10B981'];

export function DspBlockEditor({
  state,
  channel,
  channelMeters,
  masterMeters,
  engine,
  onUpdateChannel,
  onUpdateEqBand,
  onUpdateSend,
  onToggleSendMode,
  onUpdateBusEq,
  onUpdateSubgroup,
  onUpdateDca,
  onUpdateMatrix,
  onSetMasterLimiter,
  onSetFxReturn,
  onToggleGuideMode,
  onToggleAbCompare,
  onApplyReference,
  onLoadCustomAudio,
  onClearCustomAudio,
}: DspBlockEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const block = state.selectedBlock;
  const cid = channel.id;

  // 1. PREAMP EDITOR
  if (block === 'preamp') {
    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F3F5]">
              Preamp &amp; Entrada — {channel.name}
            </h2>
            <InfoTip
              title="Estructura de Ganancia (Gain Staging)"
              content="Ajusta el Preamp para que el pico promedio ronde -18 a -12 dBFS. Si entra en rojo (> -1 dBFS) saturarás el conversor A/D antes de tocar el EQ."
            />
          </div>
          <span className="font-mono text-xs text-[#9AA4B2] tabular-nums">
            Nivel Post-Preamp: {channelMeters.preampDb <= -59 ? '-∞' : channelMeters.preampDb.toFixed(1)} dBFS
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="preamp-gain" className="text-[#9AA4B2]">
                  Preamp Gain
                </label>
                <span className="font-mono font-semibold text-[#F1F3F5] tabular-nums">
                  {channel.preampGainDb >= 0 ? '+' : ''}
                  {channel.preampGainDb} dB
                </span>
              </div>
              <input
                id="preamp-gain"
                type="range"
                min={-12}
                max={30}
                step={0.5}
                value={channel.preampGainDb}
                onChange={(e) => onUpdateChannel(cid, { preampGainDb: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
            <MeterBar
              db={channelMeters.preampDb}
              orientation="horizontal"
              label="PREAMP"
              showValue
            />
          </div>

          <div className="flex flex-col justify-between gap-2.5 rounded border border-[#262B36] bg-[#161922] p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#F1F3F5]">Phantom Power +48V</div>
                <div className="text-[11px] text-[#8B95A5]">
                  Alimenta condensadores y cajas directas activas.
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateChannel(cid, { phantom48v: !channel.phantom48v })}
                className={`rounded border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                  channel.phantom48v
                    ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#FCA5A5]'
                    : 'border-[#262B36] bg-[#0F1117] text-[#8B95A5] hover:text-white'
                }`}
              >
                {channel.phantom48v ? '+48V ON' : '+48V OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-[#262B36] pt-2.5">
              <div>
                <div className="text-xs font-semibold text-[#F1F3F5]">Inversión de Polaridad (Ø)</div>
                <div className="text-[11px] text-[#8B95A5]">
                  Invierte 180° la fase para corregir cancelaciones multimic.
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateChannel(cid, { phaseInvert: !channel.phaseInvert })}
                className={`rounded border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                  channel.phaseInvert
                    ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#FCD34D]'
                    : 'border-[#262B36] bg-[#0F1117] text-[#8B95A5] hover:text-white'
                }`}
              >
                {channel.phaseInvert ? 'Ø INVERT' : 'Ø NORM'}
              </button>
            </div>
          </div>

          {/* Local Custom Audio File Drop / Loader */}
          <div className="flex flex-col justify-between rounded border border-dashed border-[#343B4B] bg-[#10131A] p-3">
            <div>
              <div className="text-xs font-semibold text-[#F1F3F5]">
                Audio Local en este Canal (Opcional)
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#8B95A5]">
                Carga un archivo <span className="font-mono">.wav</span> o{' '}
                <span className="font-mono">.mp3</span> para reemplazar el sintetizador procedural
                en {channel.shortName}.
              </p>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void onLoadCustomAudio(cid, file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded border border-[#343B4B] bg-[#181B23] px-3 py-1.5 text-xs font-medium text-[#F1F3F5] hover:border-[#FF5722] transition-colors"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {channel.customAudioName ? 'Cambiar pista' : 'Cargar .wav / .mp3'}
              </button>
              {channel.customAudioName && (
                <button
                  type="button"
                  onClick={() => onClearCustomAudio(cid)}
                  aria-label="Restaurar pista procedural"
                  className="inline-flex items-center gap-1 rounded border border-[#262B36] px-2 py-1.5 text-[11px] text-[#9AA4B2] hover:text-white"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Sintético
                </button>
              )}
            </div>
            {channel.customAudioName && (
              <div className="mt-2 truncate font-mono text-[11px] text-[#10B981]">
                Pista activa: {channel.customAudioName}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // 2. HPF EDITOR
  if (block === 'hpf') {
    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F3F5]">
              HPF (Filtro Pasa-Altos 12 dB/oct) — {channel.name}
            </h2>
            <InfoTip
              title="Cuándo y cuánto cortar con HPF"
              content="En voces y guitarras aplica HPF entre 80–120 Hz para limpiar retumbes y dejar el espectro subgrave libre exclusivamente para el Bombo y el Bajo."
            />
          </div>
          <button
            type="button"
            onClick={() => onUpdateChannel(cid, { hpfEnabled: !channel.hpfEnabled })}
            className={`rounded border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
              channel.hpfEnabled
                ? 'border-[#FF5722] bg-[#FF5722]/20 text-[#FF8A65]'
                : 'border-[#262B36] bg-[#181B23] text-[#8B95A5]'
            }`}
          >
            {channel.hpfEnabled ? 'HPF ACTIVO' : 'BYPASS'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label htmlFor="hpf-freq-slider" className="text-[#9AA4B2]">
                Frecuencia de corte (-3 dB)
              </label>
              <span className="font-mono text-sm font-bold text-[#F1F3F5] tabular-nums">
                {channel.hpfFreq} Hz
              </span>
            </div>
            <input
              id="hpf-freq-slider"
              type="range"
              min={20}
              max={350}
              step={1}
              value={channel.hpfFreq}
              onChange={(e) =>
                onUpdateChannel(cid, { hpfFreq: Number(e.target.value), hpfEnabled: true })
              }
              className="studio-slider w-full"
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[35, 80, 100, 125, 160].map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => onUpdateChannel(cid, { hpfFreq: hz, hpfEnabled: true })}
                  className="rounded border border-[#262B36] bg-[#181B23] px-2.5 py-1 font-mono text-[11px] text-[#C8D0DC] hover:border-[#FF5722]"
                >
                  {hz} Hz
                </button>
              ))}
            </div>
          </div>
          <div className="rounded border border-[#262B36] bg-[#161922] p-3 text-xs leading-relaxed text-[#B4BDCB]">
            <div className="mb-1 font-semibold text-[#F1F3F5]">Regla práctica en vivo</div>
            <p>
              Si no es Bombo, Bajo o Sub-synth, casi siempre necesita HPF entre 80 y 140 Hz. Esto
              multiplica el headroom de tus subwoofers y elimina el "barro" acústico en salas
              reverberantes.
            </p>
          </div>
        </div>
      </section>
    );
  }

  // 3. NOISE GATE EDITOR
  if (block === 'gate') {
    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F3F5]">
              Noise Gate (Compuerta de Ruido) — {channel.name}
            </h2>
            <InfoTip
              title="Uso musical del Noise Gate"
              content="Ajusta el Threshold justo por debajo de los golpes reales de la caja o bombo, y usa un Range moderado (-12 a -24 dB) para evitar cortes artificiales y conservar naturalidad."
            />
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`font-mono text-xs font-semibold ${
                !channel.gateEnabled
                  ? 'text-[#8B95A5]'
                  : channelMeters.gateOpen
                    ? 'text-[#10B981]'
                    : 'text-[#F59E0B]'
              }`}
            >
              {!channel.gateEnabled
                ? '○ BYPASS'
                : channelMeters.gateOpen
                  ? '● ABIERTO'
                  : '▲ CERRADO'}
            </span>
            <button
              type="button"
              onClick={() => onUpdateChannel(cid, { gateEnabled: !channel.gateEnabled })}
              className={`rounded border px-3 py-1.5 font-mono text-xs font-semibold ${
                channel.gateEnabled
                  ? 'border-[#FF5722] bg-[#FF5722]/20 text-[#FF8A65]'
                  : 'border-[#262B36] bg-[#181B23] text-[#8B95A5]'
              }`}
            >
              {channel.gateEnabled ? 'GATE ON' : 'GATE OFF'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <label htmlFor="gate-thresh" className="text-[#9AA4B2]">
                  Threshold (Umbral de apertura)
                </label>
                <span className="font-mono text-[#F1F3F5] tabular-nums">
                  {channel.gateThreshold} dBFS
                </span>
              </div>
              <input
                id="gate-thresh"
                type="range"
                min={-60}
                max={-4}
                step={1}
                value={channel.gateThreshold}
                onChange={(e) =>
                  onUpdateChannel(cid, {
                    gateThreshold: Number(e.target.value),
                    gateEnabled: true,
                  })
                }
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <label htmlFor="gate-range" className="text-[#9AA4B2]">
                  Range (Atenuación al cerrar)
                </label>
                <span className="font-mono text-[#F1F3F5] tabular-nums">
                  {channel.gateRange} dB
                </span>
              </div>
              <input
                id="gate-range"
                type="range"
                min={-40}
                max={-3}
                step={1}
                value={channel.gateRange}
                onChange={(e) =>
                  onUpdateChannel(cid, { gateRange: Number(e.target.value), gateEnabled: true })
                }
                className="studio-slider w-full"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center gap-3 rounded border border-[#262B36] bg-[#161922] p-3">
            <MeterBar
              db={channelMeters.postHpfDb}
              orientation="horizontal"
              label="DETECTOR"
              showValue
            />
            <MeterBar
              db={channelMeters.postGateDb}
              orientation="horizontal"
              label="SALIDA"
              showValue
            />
          </div>
        </div>
      </section>
    );
  }

  // 4. PARAMETRIC EQ + LIVE RTA + GUIDE MODE + A/B COMPARE
  if (block === 'eq') {
    const guideZones = CHANNEL_GUIDE_ZONES[cid];
    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F3F5]">
              EQ Paramétrico 4 Bandas + RTA — {channel.name}
            </h2>
            <InfoTip
              title="Ecualización Sustractiva y Modo Guía"
              content="Activa el Modo Guía para superponer las zonas críticas de este instrumento sobre el analizador RTA en vivo, y usa Comparar A/B para escuchar la diferencia contra un ajuste de referencia."
            />
            <span className="hidden xl:inline font-mono text-[11px] text-[#8B95A5]">
              {state.abCompareRef
                ? '· Escuchando Referencia (B)'
                : '· Arrastra nodos 1–4'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleGuideMode}
              className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                state.guideMode
                  ? 'border-[#06B6D4] bg-[#06B6D4]/20 text-[#22D3EE]'
                  : 'border-[#262B36] bg-[#181B23] text-[#B4BDCB] hover:text-white'
              }`}
            >
              Modo Guía {state.guideMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={onToggleAbCompare}
              className={`rounded border px-2.5 py-1 text-xs font-mono font-medium transition-colors whitespace-nowrap ${
                state.abCompareRef
                  ? 'border-[#10B981] bg-[#10B981]/20 text-[#34D399]'
                  : 'border-[#262B36] bg-[#181B23] text-[#B4BDCB] hover:text-white'
              }`}
            >
              {state.abCompareRef ? 'Comparar: REF (B)' : 'Comparar: TUYO (A)'}
            </button>
            <button
              type="button"
              onClick={onApplyReference}
              className="rounded border border-[#262B36] bg-[#181B23] px-2.5 py-1 text-xs text-[#9AA4B2] hover:border-[#10B981] hover:text-white transition-colors whitespace-nowrap"
            >
              Copiar Ref → A
            </button>
            <button
              type="button"
              onClick={() => onUpdateChannel(cid, { eqEnabled: !channel.eqEnabled })}
              className={`rounded border px-2.5 py-1 font-mono text-xs font-semibold ${
                channel.eqEnabled
                  ? 'border-[#FF5722] bg-[#FF5722]/20 text-[#FF8A65]'
                  : 'border-[#262B36] bg-[#181B23] text-[#8B95A5]'
              }`}
            >
              {channel.eqEnabled ? 'EQ ON' : 'BYPASS'}
            </button>
          </div>
        </div>

        <EqRtaCanvas
          channelId={cid}
          hpfEnabled={channel.hpfEnabled}
          hpfFreq={channel.hpfFreq}
          eqEnabled={channel.eqEnabled}
          bands={channel.eqBands}
          guideMode={state.guideMode}
          guideZones={guideZones}
          abCompareRef={state.abCompareRef}
          isPlaying={state.isPlaying}
          engine={engine}
          onUpdateBand={(idx, patch) => onUpdateEqBand(cid, idx, patch)}
        />

        {/* Guide Mode Practical Notes Strip */}
        {state.guideMode && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {guideZones.map((z) => (
              <div
                key={z.label}
                className="rounded border border-[#262B36] bg-[#161922] px-2.5 py-2 text-[11px]"
              >
                <div className="font-mono font-semibold text-[#F1F3F5]">{z.label}</div>
                <div className="mt-0.5 text-[#9AA4B2] leading-snug">{z.note}</div>
              </div>
            ))}
          </div>
        )}

        {/* 4-Band Precision Sliders */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {channel.eqBands.map((band, idx) => (
            <div
              key={band.id}
              className="rounded border border-[#262B36] bg-[#161922] p-2.5"
            >
              <div className="mb-2 flex items-center justify-between text-[11px] font-mono">
                <span className="font-semibold" style={{ color: BAND_COLORS[idx] }}>
                  {idx + 1}. {band.label}
                </span>
                <span className="text-[#9AA4B2]">{band.type === 'peaking' ? 'BELL' : 'SHELF'}</span>
              </div>

              <div className="space-y-2 text-[11px]">
                <div>
                  <div className="flex justify-between font-mono text-[#9AA4B2]">
                    <span>Freq</span>
                    <span className="text-[#F1F3F5]">
                      {band.freq >= 1000 ? `${(band.freq / 1000).toFixed(2)}k` : `${Math.round(band.freq)} Hz`}
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={`Frecuencia banda ${idx + 1}`}
                    min={idx === 0 ? 35 : idx === 1 ? 120 : idx === 2 ? 700 : 3500}
                    max={idx === 0 ? 400 : idx === 1 ? 1800 : idx === 2 ? 7500 : 15000}
                    step={idx < 2 ? 5 : 50}
                    value={band.freq}
                    onChange={(e) => onUpdateEqBand(cid, idx, { freq: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono text-[#9AA4B2]">
                    <span>Gain</span>
                    <span className="text-[#F1F3F5]">
                      {band.gain > 0 ? '+' : ''}
                      {band.gain.toFixed(1)} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={`Ganancia banda ${idx + 1}`}
                    min={-15}
                    max={15}
                    step={0.5}
                    value={band.gain}
                    onChange={(e) => onUpdateEqBand(cid, idx, { gain: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono text-[#9AA4B2]">
                    <span>Q (Ancho)</span>
                    <span className="text-[#F1F3F5]">{band.q.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    aria-label={`Ancho Q banda ${idx + 1}`}
                    min={0.5}
                    max={8}
                    step={0.1}
                    value={band.q}
                    onChange={(e) => onUpdateEqBand(cid, idx, { q: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 5. COMPRESSOR EDITOR
  if (block === 'comp') {
    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F3F5]">
              Compresor de Dinámica — {channel.name}
            </h2>
            <InfoTip
              title="Ataque, Release y Reducción de Ganancia"
              content="Un ataque rápido (5–10 ms) atrapa picos vocales o de caja; un ataque más lento (20–35 ms) deja pasar el punch del bombo antes de comprimir. Compensa la pérdida con Makeup Gain."
            />
          </div>
          <button
            type="button"
            onClick={() => onUpdateChannel(cid, { compEnabled: !channel.compEnabled })}
            className={`rounded border px-3 py-1.5 font-mono text-xs font-semibold ${
              channel.compEnabled
                ? 'border-[#FF5722] bg-[#FF5722]/20 text-[#FF8A65]'
                : 'border-[#262B36] bg-[#181B23] text-[#8B95A5]'
            }`}
          >
            {channel.compEnabled ? 'COMP ACTIVO' : 'BYPASS'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4 flex justify-center">
            <CompressorCanvas
              enabled={channel.compEnabled}
              thresholdDb={channel.compThreshold}
              ratio={channel.compRatio}
              makeupDb={channel.compMakeupDb}
              inputLevelDb={channelMeters.postEqDb}
            />
          </div>

          <div className="md:col-span-8 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between text-xs font-mono">
                  <label htmlFor="comp-thresh" className="text-[#9AA4B2]">
                    Threshold
                  </label>
                  <span className="text-[#F1F3F5]">{channel.compThreshold} dB</span>
                </div>
                <input
                  id="comp-thresh"
                  type="range"
                  min={-42}
                  max={0}
                  step={0.5}
                  value={channel.compThreshold}
                  onChange={(e) =>
                    onUpdateChannel(cid, {
                      compThreshold: Number(e.target.value),
                      compEnabled: true,
                    })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-mono">
                  <label htmlFor="comp-ratio" className="text-[#9AA4B2]">
                    Ratio
                  </label>
                  <span className="text-[#F1F3F5]">{channel.compRatio.toFixed(1)} : 1</span>
                </div>
                <input
                  id="comp-ratio"
                  type="range"
                  min={1}
                  max={16}
                  step={0.5}
                  value={channel.compRatio}
                  onChange={(e) =>
                    onUpdateChannel(cid, {
                      compRatio: Number(e.target.value),
                      compEnabled: true,
                    })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-mono">
                  <label htmlFor="comp-attack" className="text-[#9AA4B2]">
                    Attack
                  </label>
                  <span className="text-[#F1F3F5]">{channel.compAttackMs} ms</span>
                </div>
                <input
                  id="comp-attack"
                  type="range"
                  min={1}
                  max={80}
                  step={1}
                  value={channel.compAttackMs}
                  onChange={(e) =>
                    onUpdateChannel(cid, { compAttackMs: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-mono">
                  <label htmlFor="comp-release" className="text-[#9AA4B2]">
                    Release
                  </label>
                  <span className="text-[#F1F3F5]">{channel.compReleaseMs} ms</span>
                </div>
                <input
                  id="comp-release"
                  type="range"
                  min={25}
                  max={600}
                  step={5}
                  value={channel.compReleaseMs}
                  onChange={(e) =>
                    onUpdateChannel(cid, { compReleaseMs: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1 flex justify-between text-xs font-mono">
                  <label htmlFor="comp-makeup" className="text-[#9AA4B2]">
                    Makeup Gain
                  </label>
                  <span className="text-[#10B981]">+{channel.compMakeupDb.toFixed(1)} dB</span>
                </div>
                <input
                  id="comp-makeup"
                  type="range"
                  min={0}
                  max={15}
                  step={0.5}
                  value={channel.compMakeupDb}
                  onChange={(e) =>
                    onUpdateChannel(cid, { compMakeupDb: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <div className="rounded border border-[#262B36] bg-[#161922] p-3 space-y-2">
              <MeterBar
                db={channelMeters.gainReductionDb}
                orientation="horizontal"
                label="REDUCCIÓN (GR)"
                showValue
                invertedGainReduction
              />
              <MeterBar
                db={channelMeters.postCompDb}
                orientation="horizontal"
                label="SALIDA COMP"
                showValue
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 6. FADER / PAN EDITOR
  if (block === 'fader') {
    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F1F3F5]">
            Fader, Paneo y Asignación — {channel.name}
          </h2>
          <div className="flex items-center gap-2 font-mono text-xs text-[#9AA4B2]">
            <span>Subgrupo: {channel.subgroup.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>DCA: {channel.dca.toUpperCase()}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs font-mono">
                <label htmlFor="ch-fader-main" className="text-[#9AA4B2]">
                  Nivel de Fader FOH
                </label>
                <span className="text-[#F1F3F5]">
                  {channel.faderDb <= -59 ? '-∞' : `${channel.faderDb > 0 ? '+' : ''}${channel.faderDb.toFixed(1)} dB`}
                </span>
              </div>
              <input
                id="ch-fader-main"
                type="range"
                min={-60}
                max={10}
                step={0.5}
                value={channel.faderDb}
                onChange={(e) => onUpdateChannel(cid, { faderDb: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-mono">
                <label htmlFor="ch-pan-main" className="text-[#9AA4B2]">
                  Paneo Estéreo (Pan)
                </label>
                <span className="text-[#06B6D4]">
                  {Math.abs(channel.pan) < 0.03
                    ? 'CENTRO'
                    : channel.pan < 0
                      ? `IZQ ${Math.round(Math.abs(channel.pan) * 100)}%`
                      : `DER ${Math.round(channel.pan * 100)}%`}
                </span>
              </div>
              <input
                id="ch-pan-main"
                type="range"
                min={-1}
                max={1}
                step={0.02}
                value={channel.pan}
                onChange={(e) => onUpdateChannel(cid, { pan: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          </div>

          <div className="rounded border border-[#262B36] bg-[#161922] p-3 text-xs leading-relaxed text-[#B4BDCB]">
            <div className="mb-1 font-semibold text-[#F1F3F5]">
              Experimento rápido: Pre-Fader vs Post-Fader
            </div>
            <p>
              Cambia el selector de escucha superior a <strong>IEM Cantante</strong> y baja este
              fader a -60 dB. Comprobarás que el cantante sigue escuchándose con normalidad porque
              su envío es <strong>PRE-Fader</strong>. Si cambias a <strong>FOH Público</strong>, la
              voz y su reverb (<strong>POST-Fader</strong>) desaparecerán juntas.
            </p>
          </div>
        </div>
      </section>
    );
  }

  // 7. AUX SENDS (PRE vs POST FADER) + INDEPENDENT BUS EQ (FOH vs IEM vs WEDGE)
  if (block === 'sends') {
    const activeBusKey: 'foh' | 'iem1' | 'iem2' | 'wedge' =
      state.monitorBus === 'pfl' ? 'iem1' : state.monitorBus;
    const busEq = state.busEqs[activeBusKey];

    const sendDefs: Array<{
      key: keyof ChannelState['sends'];
      label: string;
      role: string;
      recommended: 'pre' | 'post';
    }> = [
      { key: 'iem1', label: 'IEM 1 Cantante', role: 'Monitoreo personal', recommended: 'pre' },
      { key: 'iem2', label: 'IEM 2 Baterista', role: 'Monitoreo personal', recommended: 'pre' },
      { key: 'wedge', label: 'Monitor de Piso', role: 'Cuña en escenario', recommended: 'pre' },
      { key: 'fxReverb', label: 'FX 1 Reverb', role: 'Efecto espacial', recommended: 'post' },
      { key: 'fxDelay', label: 'FX 2 Stereo Delay', role: 'Efecto temporal', recommended: 'post' },
    ];

    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F3F5]">
              Envíos Auxiliares (Pre/Post Fader) y EQ de Bus — {channel.name}
            </h2>
            <InfoTip
              title="Qué enviar dónde y por qué (FOH vs IEM)"
              content="En FOH ecualizamos para compensar la acústica del recinto y separar la banda. En IEM buscamos cuerpo cálido y comodidad sin fatiga en 2–5 kHz. En Monitores de Piso usamos cortes estrechos (Q alto) para eliminar acoples."
            />
          </div>
          <span className="font-mono text-xs text-[#F59E0B]">
            Bus EQ Activo: {busEq.label}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Channel Aux Sends */}
          <div className="lg:col-span-7 space-y-2.5">
            {sendDefs.map((sd) => {
              const val = channel.sends[sd.key];
              const mode = channel.sendModes[sd.key];
              const mismatch = mode !== sd.recommended;
              return (
                <div
                  key={sd.key}
                  className="flex flex-wrap items-center gap-3 rounded border border-[#262B36] bg-[#161922] px-3 py-2"
                >
                  <div className="w-36 shrink-0">
                    <div className="text-xs font-semibold text-[#F1F3F5]">{sd.label}</div>
                    <div className="text-[10px] text-[#8B95A5]">{sd.role}</div>
                  </div>
                  <input
                    type="range"
                    aria-label={`Envío de ${channel.name} a ${sd.label}`}
                    min={0}
                    max={1}
                    step={0.02}
                    value={val}
                    onChange={(e) => onUpdateSend(cid, sd.key, Number(e.target.value))}
                    className="studio-slider flex-1 min-w-[100px]"
                  />
                  <span className="w-10 text-right font-mono text-xs text-[#F1F3F5] tabular-nums">
                    {Math.round(val * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleSendMode(cid, sd.key)}
                    className={`rounded border px-2 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      mode === 'pre'
                        ? 'border-[#06B6D4] bg-[#06B6D4]/15 text-[#22D3EE]'
                        : 'border-[#A855F7] bg-[#A855F7]/15 text-[#D8B4FE]'
                    }`}
                  >
                    {mode === 'pre' ? 'PRE-FADER' : 'POST-FADER'}
                  </button>
                  {mismatch && (
                    <span className="text-[10px] font-mono text-[#F59E0B]">
                      ▲ Sugerido: {sd.recommended.toUpperCase()}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Independent Bus EQ (FOH vs IEM vs Wedge) */}
          <div className="lg:col-span-5 rounded border border-[#262B36] bg-[#161922] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="text-xs font-semibold text-[#F1F3F5]">
                EQ Independiente de Bus: {busEq.label}
              </div>
              <button
                type="button"
                onClick={() => onUpdateBusEq(activeBusKey, { enabled: !busEq.enabled })}
                className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                  busEq.enabled
                    ? 'border-[#10B981] text-[#34D399]'
                    : 'border-[#262B36] text-[#8B95A5]'
                }`}
              >
                {busEq.enabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-mono">
              <div>
                <div className="flex justify-between text-[#9AA4B2]">
                  <span>Graves (100 Hz)</span>
                  <span className="text-[#F1F3F5]">
                    {busEq.lowGain > 0 ? '+' : ''}
                    {busEq.lowGain.toFixed(1)} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={-12}
                  max={10}
                  step={0.5}
                  value={busEq.lowGain}
                  onChange={(e) =>
                    onUpdateBusEq(activeBusKey, { lowGain: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[#9AA4B2]">
                  <span>Notch / Medios Freq</span>
                  <span className="text-[#F59E0B]">{Math.round(busEq.midFreq)} Hz</span>
                </div>
                <input
                  type="range"
                  min={250}
                  max={6500}
                  step={25}
                  value={busEq.midFreq}
                  onChange={(e) =>
                    onUpdateBusEq(activeBusKey, { midFreq: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[#9AA4B2]">
                    <span>Med Gain</span>
                    <span className="text-[#F1F3F5]">
                      {busEq.midGain > 0 ? '+' : ''}
                      {busEq.midGain.toFixed(1)} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-15}
                    max={10}
                    step={0.5}
                    value={busEq.midGain}
                    onChange={(e) =>
                      onUpdateBusEq(activeBusKey, { midGain: Number(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[#9AA4B2]">
                    <span>Ancho Q</span>
                    <span className="text-[#F1F3F5]">{busEq.midQ.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={10}
                    step={0.2}
                    value={busEq.midQ}
                    onChange={(e) =>
                      onUpdateBusEq(activeBusKey, { midQ: Number(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[#9AA4B2]">
                  <span>Agudos (8 kHz)</span>
                  <span className="text-[#F1F3F5]">
                    {busEq.highGain > 0 ? '+' : ''}
                    {busEq.highGain.toFixed(1)} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={-12}
                  max={10}
                  step={0.5}
                  value={busEq.highGain}
                  onChange={(e) =>
                    onUpdateBusEq(activeBusKey, { highGain: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <p className="mt-2.5 text-[11px] leading-snug text-[#8B95A5]">
              {activeBusKey === 'foh'
                ? 'FOH: compensa la sala y asegura claridad de mezcla para todo el público.'
                : activeBusKey === 'wedge'
                  ? 'Monitor Piso: recorta 100 Hz y usa Q alto (6–10) para cazar frecuencias de acople.'
                  : 'IEM: prioriza calidez natural y recorte suave en 2.5–4 kHz para evitar fatiga auditiva.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  // 8. SUBGROUPS (SUMMING + BUS COMP) vs DCAs (REMOTE CONTROL) + FX RETURNS
  if (block === 'buses') {
    const sgIds: SubgroupId[] = ['drums', 'instruments', 'vocals'];
    const dcaIds: DcaId[] = ['dca1', 'dca2', 'dca3'];

    return (
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F3F5]">
              Subgrupos (Suma + Compresión de Bus) vs. DCAs (Control Remoto)
            </h2>
            <InfoTip
              title="Diferencia clave entre Subgrupo y DCA"
              content="Un Subgrupo recibe y suma audio real: permite insertar un Compresor de Bus sobre toda la Batería o todas las Voces. Un DCA NO transporta audio; solo escala remotamente el fader de los canales asignados (respetando la proporción de envíos post-fader)."
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Subgroups */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="text-xs font-semibold text-[#06B6D4]">
              Subgrupos de Audio (Permiten Bus Compression)
            </div>
            {sgIds.map((sid) => {
              const sg = state.subgroups[sid];
              return (
                <div
                  key={sid}
                  className="rounded border border-[#262B36] bg-[#161922] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F1F3F5]">{sg.name}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateSubgroup(sid, { compEnabled: !sg.compEnabled })}
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                          sg.compEnabled
                            ? 'border-[#FF5722] bg-[#FF5722]/15 text-[#FF8A65]'
                            : 'border-[#262B36] text-[#8B95A5]'
                        }`}
                      >
                        Bus Comp {sg.compEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSubgroup(sid, { mute: !sg.mute })}
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                          sg.mute
                            ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#FCA5A5]'
                            : 'border-[#262B36] text-[#8B95A5]'
                        }`}
                      >
                        MUTE
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-14 font-mono text-[11px] text-[#9AA4B2]">Fader</span>
                    <input
                      type="range"
                      min={-40}
                      max={6}
                      step={0.5}
                      value={sg.faderDb}
                      onChange={(e) => onUpdateSubgroup(sid, { faderDb: Number(e.target.value) })}
                      className="studio-slider flex-1"
                    />
                    <span className="w-14 text-right font-mono text-xs text-[#F1F3F5] tabular-nums">
                      {sg.faderDb > 0 ? '+' : ''}
                      {sg.faderDb.toFixed(1)} dB
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* DCAs + FX Returns */}
          <div className="lg:col-span-6 space-y-3">
            <div className="text-xs font-semibold text-[#F59E0B]">
              DCAs (Control de Volumen Remoto · Sin Procesamiento)
            </div>
            <div className="space-y-2">
              {dcaIds.map((did) => {
                const dca = state.dcas[did];
                return (
                  <div
                    key={did}
                    className="flex items-center gap-3 rounded border border-[#262B36] bg-[#161922] px-3 py-2"
                  >
                    <span className="w-28 text-xs font-semibold text-[#F1F3F5] shrink-0">
                      {dca.name}
                    </span>
                    <input
                      type="range"
                      min={-30}
                      max={6}
                      step={0.5}
                      value={dca.faderDb}
                      onChange={(e) => onUpdateDca(did, { faderDb: Number(e.target.value) })}
                      className="studio-slider flex-1"
                    />
                    <span className="w-14 text-right font-mono text-xs text-[#F1F3F5] tabular-nums">
                      {dca.faderDb > 0 ? '+' : ''}
                      {dca.faderDb.toFixed(1)} dB
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateDca(did, { mute: !dca.mute })}
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                        dca.mute
                          ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#FCA5A5]'
                          : 'border-[#262B36] text-[#8B95A5]'
                      }`}
                    >
                      MUTE
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded border border-[#262B36] bg-[#161922] p-3 space-y-2">
              <div className="text-xs font-semibold text-[#A855F7]">Retornos de Efectos (FX Returns)</div>
              <div className="flex items-center gap-3">
                <span className="w-24 font-mono text-[11px] text-[#9AA4B2]">FX 1 Reverb</span>
                <input
                  type="range"
                  min={-40}
                  max={6}
                  step={0.5}
                  value={state.fxReverbReturnDb}
                  onChange={(e) => onSetFxReturn('reverb', Number(e.target.value))}
                  className="studio-slider flex-1"
                />
                <span className="w-12 text-right font-mono text-xs text-[#F1F3F5]">
                  {state.fxReverbReturnDb} dB
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-24 font-mono text-[11px] text-[#9AA4B2]">FX 2 Delay</span>
                <input
                  type="range"
                  min={-40}
                  max={6}
                  step={0.5}
                  value={state.fxDelayReturnDb}
                  onChange={(e) => onSetFxReturn('delay', Number(e.target.value))}
                  className="studio-slider flex-1"
                />
                <span className="w-12 text-right font-mono text-xs text-[#F1F3F5]">
                  {state.fxDelayReturnDb} dB
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 9. OUTPUT MATRICES & MASTER PROTECTION LIMITER
  const matrixIds: MatrixId[] = ['foh', 'subs', 'delays', 'stream'];
  return (
    <section className="rounded-md border border-[#262B36] bg-[#12141A] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[#F1F3F5]">
            Matrices de Salida y Limitador Master
          </h2>
          <InfoTip
            title="Matrices de Distribución y Alineación"
            content="Las matrices toman la mezcla Master y alimentan cada sistema físico con su propio nivel, delay temporal (enlazado al Módulo 1) y limitador de protección."
          />
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-[#9AA4B2]">Umbral Limitador Master:</span>
          <input
            type="range"
            aria-label="Umbral del limitador master"
            min={-16}
            max={0}
            step={0.5}
            value={state.masterLimiterThresholdDb}
            onChange={(e) => onSetMasterLimiter(Number(e.target.value))}
            className="studio-slider w-28"
          />
          <span className="text-[#FF5722] font-semibold tabular-nums">
            {state.masterLimiterThresholdDb.toFixed(1)} dBFS
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {matrixIds.map((mid) => {
          const mx = state.matrices[mid];
          return (
            <div
              key={mid}
              className="flex flex-col justify-between gap-2.5 rounded border border-[#262B36] bg-[#161922] p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F1F3F5]">{mx.name}</span>
                <button
                  type="button"
                  onClick={() => onUpdateMatrix(mid, { mute: !mx.mute })}
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                    mx.mute
                      ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#FCA5A5]'
                      : 'border-[#262B36] text-[#8B95A5]'
                  }`}
                >
                  {mx.mute ? 'MUTE' : 'ON'}
                </button>
              </div>

              <div className="space-y-2 text-[11px] font-mono">
                <div>
                  <div className="flex justify-between text-[#9AA4B2]">
                    <span>Nivel</span>
                    <span className="text-[#F1F3F5]">
                      {mx.levelDb > 0 ? '+' : ''}
                      {mx.levelDb.toFixed(1)} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={`Nivel ${mx.name}`}
                    min={-30}
                    max={6}
                    step={0.5}
                    value={mx.levelDb}
                    onChange={(e) => onUpdateMatrix(mid, { levelDb: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[#9AA4B2]">
                    <span>Delay {mid === 'delays' ? '(Sync Mod 1)' : ''}</span>
                    <span className="text-[#06B6D4]">{mx.delayMs.toFixed(1)} ms</span>
                  </div>
                  <input
                    type="range"
                    aria-label={`Delay en milisegundos ${mx.name}`}
                    min={0}
                    max={150}
                    step={0.5}
                    value={mx.delayMs}
                    onChange={(e) => onUpdateMatrix(mid, { delayMs: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-[#262B36] pt-2">
                  <span className="text-[#9AA4B2]">Limitador</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMatrix(mid, { limiterEnabled: !mx.limiterEnabled })
                    }
                    className={`rounded border px-2 py-0.5 text-[10px] ${
                      mx.limiterEnabled
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                        : 'border-[#262B36] text-[#8B95A5]'
                    }`}
                  >
                    {mx.limiterEnabled ? `${mx.limiterThresholdDb} dB` : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3">
        <MeterBar
          db={masterMeters.limiterGrDb}
          orientation="horizontal"
          label="MASTER LIM GR"
          showValue
          invertedGainReduction
        />
      </div>
    </section>
  );
}
