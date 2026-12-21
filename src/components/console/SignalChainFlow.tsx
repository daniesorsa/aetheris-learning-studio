import { ChevronRight } from 'lucide-react';
import type {
  ChannelMeters,
  ChannelState,
  MasterMeters,
  SignalBlockId,
} from '../../types/audio';
import { InfoTip } from '../ui/InfoTip';
import { MeterBar } from '../ui/MeterBar';

interface SignalChainFlowProps {
  channel: ChannelState;
  channelMeters: ChannelMeters;
  masterMeters: MasterMeters;
  selectedBlock: SignalBlockId;
  onSelectBlock: (block: SignalBlockId) => void;
}

interface BlockDef {
  id: SignalBlockId;
  title: string;
  tipTitle: string;
  tipBody: string;
  active: boolean;
  summary: string;
  meterAfterDb?: number;
}

export function SignalChainFlow({
  channel,
  channelMeters,
  masterMeters,
  selectedBlock,
  onSelectBlock,
}: SignalChainFlowProps) {
  const blocks: BlockDef[] = [
    {
      id: 'preamp',
      title: 'Preamp',
      tipTitle: '1. Preamplificador (Gain, +48V, Fase Ø)',
      tipBody:
        'Eleva la señal débil del micrófono (-50 dBu) a nivel de línea saludable antes de procesar nada. Una mala ganancia inicial introduce ruido o distorsión irreversible en toda la cadena.',
      active: true,
      summary: `${channel.preampGainDb >= 0 ? '+' : ''}${channel.preampGainDb} dB${channel.phaseInvert ? ' · Ø' : ''}`,
      meterAfterDb: channelMeters.preampDb,
    },
    {
      id: 'hpf',
      title: 'HPF',
      tipTitle: '2. Filtro Pasa-Altos (High-Pass Filter)',
      tipBody:
        'Se coloca al inicio para eliminar graves inútiles (pisadas, viento, sangrado de subs) ANTES de que disparen el Gate o hagan bombear al Compresor.',
      active: channel.hpfEnabled,
      summary: channel.hpfEnabled ? `${channel.hpfFreq} Hz` : 'Bypass',
      meterAfterDb: channelMeters.postHpfDb,
    },
    {
      id: 'gate',
      title: 'Gate',
      tipTitle: '3. Noise Gate (Compuerta de Ruido)',
      tipBody:
        'Cierra el canal cuando el instrumento no suena para evitar bleed de escenario en batería o micrófonos abiertos. Debe ir antes del EQ y Compresor para leer transitorios limpios.',
      active: channel.gateEnabled,
      summary: channel.gateEnabled
        ? `${channel.gateThreshold} dB · ${channelMeters.gateOpen ? 'OPEN' : 'SHUT'}`
        : 'Bypass',
      meterAfterDb: channelMeters.postGateDb,
    },
    {
      id: 'eq',
      title: 'EQ 4B + RTA',
      tipTitle: '4. Ecualizador Paramétrico (Pre-Compresor)',
      tipBody:
        'Limpiar frecuencias problemáticas (ej. barro en 300 Hz) antes del compresor evita que esas resonancias activen la reducción de ganancia innecesariamente.',
      active: channel.eqEnabled,
      summary: channel.eqEnabled ? 'Activo · RTA' : 'Bypass',
      meterAfterDb: channelMeters.postEqDb,
    },
    {
      id: 'comp',
      title: 'Compresor',
      tipTitle: '5. Dinámica (Compresor)',
      tipBody:
        'Controla picos y nivela la interpretación después de haber limpiado la señal con HPF y EQ. Así el compresor trabaja musicalmente y con estabilidad.',
      active: channel.compEnabled,
      summary: channel.compEnabled
        ? `${channel.compRatio}:1 · -${channelMeters.gainReductionDb.toFixed(1)}dB`
        : 'Bypass',
      meterAfterDb: channelMeters.postCompDb,
    },
    {
      id: 'fader',
      title: 'Fader / Pan',
      tipTitle: '6. Fader de Canal y Paneo',
      tipBody:
        'Define el balance relativo del instrumento en la mezcla FOH y su posición estéreo. Los envíos Pre-Fader (IEM/Monitores) se toman justo antes de este punto.',
      active: !channel.mute,
      summary: channel.mute
        ? 'MUTE'
        : `${channel.faderDb > 0 ? '+' : ''}${channel.faderDb.toFixed(1)} dB`,
      meterAfterDb: channelMeters.postFaderDb,
    },
    {
      id: 'sends',
      title: 'Envíos Aux',
      tipTitle: '7. Envíos Pre-Fader (IEM/Wedge) vs Post-Fader (FX)',
      tipBody:
        'Los monitores e IEM van PRE-Fader para que bajar la voz en el público no deje sin escucha al cantante. Las reverbs y delays van POST-Fader para desaparecer si bajas el fader.',
      active: true,
      summary: `IEM1 ${channel.sendModes.iem1.toUpperCase()} · FX ${channel.sendModes.fxReverb.toUpperCase()}`,
    },
    {
      id: 'buses',
      title: 'Sub / DCA',
      tipTitle: '8. Subgrupos vs DCAs',
      tipBody:
        'Un Subgrupo suma físicamente el audio de varios canales para aplicar compresión de bus (ej. pegamento en Batería). Un DCA solo controla el volumen remoto de los faders sin sumar audio.',
      active: true,
      summary: `${channel.subgroup.toUpperCase()} · ${channel.dca.toUpperCase()}`,
    },
    {
      id: 'matrices',
      title: 'Matrices / Lim',
      tipTitle: '9. Matrices de Salida y Limitador Master',
      tipBody:
        'Distribuyen la mezcla final hacia FOH L/R, Subwoofers, Torres de Delay (con alineación en ms) y Livestream, protegiendo amplificadores y oídos con limitadores.',
      active: true,
      summary:
        masterMeters.limiterGrDb > 0.2
          ? `LIM -${masterMeters.limiterGrDb.toFixed(1)} dB`
          : 'Protegido',
      meterAfterDb: Math.max(masterMeters.leftDb, masterMeters.rightDb),
    },
  ];

  return (
    <section
      aria-label="Diagrama interactivo de Signal Chain"
      className="rounded-md border border-[#262B36] bg-[#12141A] p-3.5"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#F1F3F5]">
            Flujo de Señal (Signal Chain)
          </span>
          <span aria-hidden="true" className="text-[#4B5563]">·</span>
          <span className="font-mono" style={{ color: channel.color }}>
            {channel.name}
          </span>
          {channelMeters.clip && (
            <span className="font-mono font-semibold text-[#EF4444]">
              ▲ CLIP DETECTADO
            </span>
          )}
        </div>
        <span className="text-[11px] text-[#8B95A5]">
          Haz clic en cualquier bloque para abrir su editor DSP
        </span>
      </div>

      <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
        {blocks.map((block, index) => {
          const isSelected = selectedBlock === block.id;
          return (
            <div key={block.id} className="flex items-center gap-1 shrink-0">
              <div
                className={`group relative flex min-w-[112px] flex-col justify-between rounded border px-2.5 py-2 transition-colors ${
                  isSelected
                    ? 'border-[#FF5722] bg-[#FF5722]/15'
                    : block.active
                      ? 'border-[#2E3545] bg-[#161922] hover:border-[#4B5563]'
                      : 'border-[#222631] bg-[#0F1117] opacity-70 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectBlock(block.id)}
                    className="text-left text-xs font-semibold text-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#FF5722] whitespace-nowrap"
                  >
                    {block.title}
                  </button>
                  <InfoTip
                    title={block.tipTitle}
                    content={block.tipBody}
                    align={index > 5 ? 'right' : index < 2 ? 'left' : 'center'}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onSelectBlock(block.id)}
                  className="mt-1.5 text-left font-mono text-[10px] text-[#9AA4B2] hover:text-white whitespace-nowrap tabular-nums"
                >
                  {block.summary}
                </button>
              </div>

              {/* Inter-stage dBFS meter + flow arrow */}
              {index < blocks.length - 1 && (
                <div className="flex items-center gap-0.5 px-0.5">
                  {typeof block.meterAfterDb === 'number' && (
                    <MeterBar
                      db={block.meterAfterDb}
                      orientation="vertical"
                      heightClass="h-10"
                      widthClass="w-1.5"
                    />
                  )}
                  <ChevronRight className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
