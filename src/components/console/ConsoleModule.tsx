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
  SignalBlockId,
  SubgroupId,
  SubgroupState,
} from '../../types/audio';
import type { LiveBandEngine } from '../../audio/LiveBandEngine';
import { SignalChainFlow } from './SignalChainFlow';
import { DspBlockEditor } from './DspBlockEditor';
import { MixerStrips } from './MixerStrips';

interface ConsoleModuleProps {
  state: AudioLabState;
  meters: {
    channels: Record<ChannelId, ChannelMeters>;
    master: MasterMeters;
  };
  engine: LiveBandEngine;
  onSelectChannel: (cid: ChannelId) => void;
  onSelectBlock: (block: SignalBlockId) => void;
  onUpdateChannel: (cid: ChannelId, patch: Partial<ChannelState>) => void;
  onUpdateEqBand: (cid: ChannelId, idx: number, patch: Partial<EqBand>) => void;
  onUpdateSend: (cid: ChannelId, key: keyof ChannelState['sends'], val: number) => void;
  onToggleSendMode: (cid: ChannelId, key: keyof ChannelState['sendModes']) => void;
  onUpdateBusEq: (busId: 'foh' | 'iem1' | 'iem2' | 'wedge', patch: Partial<BusEqState>) => void;
  onUpdateSubgroup: (sid: SubgroupId, patch: Partial<SubgroupState>) => void;
  onUpdateDca: (did: DcaId, patch: Partial<DcaState>) => void;
  onUpdateMatrix: (mid: MatrixId, patch: Partial<MatrixState>) => void;
  onSetMasterFader: (db: number) => void;
  onSetMasterLimiter: (db: number) => void;
  onSetFxReturn: (fx: 'reverb' | 'delay', db: number) => void;
  onToggleGuideMode: () => void;
  onToggleAbCompare: () => void;
  onApplyReference: () => void;
  onLoadCustomAudio: (cid: ChannelId, file: File) => Promise<boolean>;
  onClearCustomAudio: (cid: ChannelId) => void;
  onResetSolos: () => void;
}

export function ConsoleModule({
  state,
  meters,
  engine,
  onSelectChannel,
  onSelectBlock,
  onUpdateChannel,
  onUpdateEqBand,
  onUpdateSend,
  onToggleSendMode,
  onUpdateBusEq,
  onUpdateSubgroup,
  onUpdateDca,
  onUpdateMatrix,
  onSetMasterFader,
  onSetMasterLimiter,
  onSetFxReturn,
  onToggleGuideMode,
  onToggleAbCompare,
  onApplyReference,
  onLoadCustomAudio,
  onClearCustomAudio,
  onResetSolos,
}: ConsoleModuleProps) {
  const selectedChannel = state.channels[state.selectedChannelId];
  const selectedChannelMeters = meters.channels[state.selectedChannelId];

  return (
    <div className="flex flex-col gap-4">
      {/* A. Interactive Block-by-Block Signal Chain Flow */}
      <SignalChainFlow
        channel={selectedChannel}
        channelMeters={selectedChannelMeters}
        masterMeters={meters.master}
        selectedBlock={state.selectedBlock}
        onSelectBlock={onSelectBlock}
      />

      {/* B. Active DSP Stage Editor (EQ+RTA, Compressor, Pre/Post Sends & IEM Bus EQ, Subgroups/DCA, Matrices) */}
      <DspBlockEditor
        state={state}
        channel={selectedChannel}
        channelMeters={selectedChannelMeters}
        masterMeters={meters.master}
        engine={engine}
        onUpdateChannel={onUpdateChannel}
        onUpdateEqBand={onUpdateEqBand}
        onUpdateSend={onUpdateSend}
        onToggleSendMode={onToggleSendMode}
        onUpdateBusEq={onUpdateBusEq}
        onUpdateSubgroup={onUpdateSubgroup}
        onUpdateDca={onUpdateDca}
        onUpdateMatrix={onUpdateMatrix}
        onSetMasterLimiter={onSetMasterLimiter}
        onSetFxReturn={onSetFxReturn}
        onToggleGuideMode={onToggleGuideMode}
        onToggleAbCompare={onToggleAbCompare}
        onApplyReference={onApplyReference}
        onLoadCustomAudio={onLoadCustomAudio}
        onClearCustomAudio={onClearCustomAudio}
      />

      {/* C. 6-Channel Multipista Fader Bank + Master Strip */}
      <MixerStrips
        state={state}
        channelMeters={meters.channels}
        masterMeters={meters.master}
        onSelectChannel={onSelectChannel}
        onUpdateChannel={onUpdateChannel}
        onSetMasterFader={onSetMasterFader}
        onResetSolos={onResetSolos}
      />
    </div>
  );
}
