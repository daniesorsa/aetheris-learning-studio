import type {
  AudioLabState,
  ChannelId,
  ChannelMeters,
  ChannelState,
  MasterMeters,
} from '../../types/audio';
import { CHANNEL_ORDER } from '../../state/presets';
import { MeterBar } from '../ui/MeterBar';

interface MixerStripsProps {
  state: AudioLabState;
  channelMeters: Record<ChannelId, ChannelMeters>;
  masterMeters: MasterMeters;
  onSelectChannel: (cid: ChannelId) => void;
  onUpdateChannel: (cid: ChannelId, patch: Partial<ChannelState>) => void;
  onSetMasterFader: (db: number) => void;
  onResetSolos: () => void;
}

export function MixerStrips({
  state,
  channelMeters,
  masterMeters,
  onSelectChannel,
  onUpdateChannel,
  onSetMasterFader,
  onResetSolos,
}: MixerStripsProps) {
  const anySolo = CHANNEL_ORDER.some((cid) => state.channels[cid].solo);

  return (
    <section
      aria-label="Banco de canales y faders de la consola"
      className="rounded-md border border-[#262B36] bg-[#12141A] p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-[#F1F3F5]">
            Canales Multipista (LiveBandEngine) + Master FOH
          </span>
          <span aria-hidden="true" className="text-[#4B5563]">·</span>
          <span className="text-[#8B95A5]">
            Selecciona un canal para editar su Signal Chain arriba
          </span>
        </div>
        {anySolo && (
          <button
            type="button"
            onClick={onResetSolos}
            className="rounded border border-[#F59E0B] bg-[#F59E0B]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FCD34D] hover:bg-[#F59E0B]/25 transition-colors"
          >
            Limpiar Solo activo
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
        {CHANNEL_ORDER.map((cid) => {
          const ch = state.channels[cid];
          const m = channelMeters[cid];
          const selected = state.selectedChannelId === cid;

          return (
            <div
              key={cid}
              className={`flex flex-col justify-between rounded border p-2.5 transition-colors ${
                selected
                  ? 'border-[#FF5722] bg-[#1A1D27]'
                  : 'border-[#262B36] bg-[#151821] hover:border-[#3A4254]'
              }`}
            >
              {/* Header & Channel Select */}
              <div>
                <button
                  type="button"
                  onClick={() => onSelectChannel(cid)}
                  className="w-full text-left focus-visible:outline-2 focus-visible:outline-[#FF5722]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="font-mono text-xs font-bold"
                      style={{ color: ch.color }}
                    >
                      {ch.shortName}
                    </span>
                    <span className="font-mono text-[10px] text-[#7A8496]">
                      {ch.subgroup === 'drums' ? 'BAT' : ch.subgroup === 'instruments' ? 'INS' : 'VOZ'}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#C8D0DC]">
                    {ch.name}
                  </div>
                </button>

                {/* Quick DSP status flags */}
                <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[9px] text-[#7A8496]">
                  <span className={ch.hpfEnabled ? 'text-[#06B6D4]' : ''}>HPF</span>
                  <span className={ch.eqEnabled ? 'text-[#FF5722]' : ''}>EQ</span>
                  <span className={ch.compEnabled ? 'text-[#F59E0B]' : ''}>CMP</span>
                  {ch.customAudioName && <span className="text-[#10B981]">WAV</span>}
                </div>
              </div>

              {/* Pan control */}
              <div className="my-2.5">
                <div className="flex justify-between font-mono text-[10px] text-[#8B95A5]">
                  <span>PAN</span>
                  <span>
                    {Math.abs(ch.pan) < 0.03
                      ? 'C'
                      : ch.pan < 0
                        ? `L${Math.round(Math.abs(ch.pan) * 100)}`
                        : `R${Math.round(ch.pan * 100)}`}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={`Paneo ${ch.name}`}
                  min={-1}
                  max={1}
                  step={0.05}
                  value={ch.pan}
                  onChange={(e) => onUpdateChannel(cid, { pan: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              {/* Vertical Meter + Fader Level */}
              <div className="my-1.5 flex items-center justify-between gap-2 rounded bg-[#0E1016] p-2 border border-[#222631]">
                <MeterBar
                  db={m.postFaderDb}
                  orientation="vertical"
                  heightClass="h-24"
                  widthClass="w-2.5"
                />
                <div className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-[#F1F3F5] tabular-nums">
                    {ch.faderDb <= -59
                      ? '-∞'
                      : `${ch.faderDb > 0 ? '+' : ''}${ch.faderDb.toFixed(1)}`}
                  </span>
                  <span className="font-mono text-[9px] text-[#7A8496]">dB FOH</span>
                  <input
                    type="range"
                    aria-label={`Fader FOH ${ch.name}`}
                    min={-60}
                    max={10}
                    step={0.5}
                    value={ch.faderDb}
                    onChange={(e) => onUpdateChannel(cid, { faderDb: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                  {m.gainReductionDb > 0.2 && (
                    <span className="font-mono text-[9px] text-[#F59E0B] tabular-nums">
                      GR -{m.gainReductionDb.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>

              {/* Solo / Mute */}
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateChannel(cid, { solo: !ch.solo })}
                  aria-label={`Solo ${ch.name}`}
                  className={`rounded border py-1 font-mono text-[11px] font-semibold transition-colors ${
                    ch.solo
                      ? 'border-[#F59E0B] bg-[#F59E0B] text-[#0A0B0E]'
                      : 'border-[#262B36] bg-[#10131A] text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  SOLO
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateChannel(cid, { mute: !ch.mute })}
                  aria-label={`Mute ${ch.name}`}
                  className={`rounded border py-1 font-mono text-[11px] font-semibold transition-colors ${
                    ch.mute
                      ? 'border-[#EF4444] bg-[#EF4444] text-white'
                      : 'border-[#262B36] bg-[#10131A] text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  MUTE
                </button>
              </div>
            </div>
          );
        })}

        {/* Master FOH Strip */}
        <div className="flex flex-col justify-between rounded border border-[#343B4B] bg-[#181C26] p-2.5">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#FF5722]">MASTER</span>
              <span className="font-mono text-[10px] text-[#10B981]">LIM ON</span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#C8D0DC]">Salida FOH L/R</div>
          </div>

          <div className="my-2 flex items-center justify-center gap-2 rounded border border-[#262B36] bg-[#0A0B0E] p-2">
            <MeterBar db={masterMeters.leftDb} orientation="vertical" heightClass="h-28" widthClass="w-3" />
            <MeterBar db={masterMeters.rightDb} orientation="vertical" heightClass="h-28" widthClass="w-3" />
            <MeterBar
              db={masterMeters.limiterGrDb}
              orientation="vertical"
              heightClass="h-28"
              widthClass="w-2"
              invertedGainReduction
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-xs">
              <span className="text-[#8B95A5]">FOH</span>
              <span className="font-semibold text-[#F1F3F5] tabular-nums">
                {state.masterFaderDb <= -59
                  ? '-∞'
                  : `${state.masterFaderDb > 0 ? '+' : ''}${state.masterFaderDb.toFixed(1)} dB`}
              </span>
            </div>
            <input
              type="range"
              aria-label="Master Fader FOH"
              min={-60}
              max={6}
              step={0.5}
              value={state.masterFaderDb}
              onChange={(e) => onSetMasterFader(Number(e.target.value))}
              className="studio-slider w-full"
            />
            <div className="text-center font-mono text-[10px] text-[#8B95A5]">
              {masterMeters.clip ? (
                <span className="text-[#EF4444] font-semibold">▲ CLIP LIMITADO</span>
              ) : (
                <span>Escucha: {state.monitorBus.toUpperCase()}</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
