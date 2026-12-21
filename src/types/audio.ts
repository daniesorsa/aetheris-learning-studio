export type ModuleTab = 'stage' | 'console' | 'hardware' | 'missions';

export type ChannelId = 'kick' | 'snare' | 'bass' | 'keys' | 'vocal' | 'choir';

export type SubgroupId = 'drums' | 'instruments' | 'vocals';

export type DcaId = 'dca1' | 'dca2' | 'dca3';

export type MatrixId = 'foh' | 'subs' | 'delays' | 'stream';

export type MonitorBusId = 'foh' | 'iem1' | 'iem2' | 'wedge' | 'pfl';

export type SignalSourceMode = 'band' | 'pink_noise' | 'sine' | 'impulse';

export type VenueId = 'church' | 'club' | 'theater' | 'outdoor' | 'gym';

export type SubConfig = 'lr' | 'mono_center' | 'cardioid_endfire';

export type SignalBlockId =
  | 'preamp'
  | 'hpf'
  | 'gate'
  | 'eq'
  | 'comp'
  | 'fader'
  | 'sends'
  | 'buses'
  | 'matrices';

export interface EqBand {
  id: string;
  label: string;
  type: 'lowshelf' | 'peaking' | 'highshelf';
  freq: number;
  gain: number;
  q: number;
}

export interface ChannelSends {
  iem1: number; // 0 to 1
  iem2: number;
  wedge: number;
  fxReverb: number;
  fxDelay: number;
}

export interface ChannelSendModes {
  iem1: 'pre' | 'post';
  iem2: 'pre' | 'post';
  wedge: 'pre' | 'post';
  fxReverb: 'pre' | 'post';
  fxDelay: 'pre' | 'post';
}

export interface ChannelState {
  id: ChannelId;
  name: string;
  shortName: string;
  color: string;
  subgroup: SubgroupId;
  dca: DcaId;
  preampGainDb: number; // -12 to +36 dB
  phantom48v: boolean;
  phaseInvert: boolean;
  hpfEnabled: boolean;
  hpfFreq: number; // 20 to 400 Hz
  gateEnabled: boolean;
  gateThreshold: number; // -60 to 0 dB
  gateRange: number; // -40 to 0 dB
  eqEnabled: boolean;
  eqBands: EqBand[];
  compEnabled: boolean;
  compThreshold: number; // -48 to 0 dB
  compRatio: number; // 1 to 20
  compAttackMs: number; // 1 to 100 ms
  compReleaseMs: number; // 20 to 800 ms
  compMakeupDb: number; // 0 to 18 dB
  faderDb: number; // -60 to +10 dB
  pan: number; // -1 to +1
  mute: boolean;
  solo: boolean;
  sends: ChannelSends;
  sendModes: ChannelSendModes;
  customAudioName: string | null;
}

export interface BusEqState {
  id: 'foh' | 'iem1' | 'iem2' | 'wedge';
  label: string;
  enabled: boolean;
  lowGain: number; // 100 Hz
  midFreq: number; // 400 - 6000 Hz
  midGain: number; // -15 to +12 dB
  midQ: number; // 0.7 to 10
  highGain: number; // 8000 Hz
  levelDb: number;
}

export interface SubgroupState {
  id: SubgroupId;
  name: string;
  faderDb: number;
  mute: boolean;
  compEnabled: boolean;
  compThreshold: number;
  compRatio: number;
}

export interface DcaState {
  id: DcaId;
  name: string;
  faderDb: number;
  mute: boolean;
}

export interface MatrixState {
  id: MatrixId;
  name: string;
  levelDb: number;
  mute: boolean;
  delayMs: number;
  limiterEnabled: boolean;
  limiterThresholdDb: number;
}

export interface Vec2 {
  x: number; // meters from left wall
  y: number; // meters from back of stage (0 = back wall)
}

export type StageElementKind =
  | 'main_l'
  | 'main_r'
  | 'sub_l'
  | 'sub_r'
  | 'front_fill'
  | 'delay_l'
  | 'delay_r'
  | 'wedge'
  | 'listener';

export interface StageElement {
  id: string;
  kind: StageElementKind;
  label: string;
  shortLabel: string;
  x: number;
  y: number;
  enabled: boolean;
}

export interface VenuePreset {
  id: VenueId;
  name: string;
  subtitle: string;
  widthM: number;
  lengthM: number;
  stageDepthM: number;
  rt60Sec: number;
  wallReflection: number; // 0 (outdoor) to 0.85 (gym/church)
  advice: string[];
}

export interface StageState {
  venueId: VenueId;
  subConfig: SubConfig;
  showWavefronts: boolean;
  showHeatmap: boolean;
  inspectFreqHz: number;
  delayTowerMs: number;
  haasOffsetMs: number;
  elements: StageElement[];
}

export interface MissionProgressRecord {
  completedIds: string[];
  scores: Record<string, number>;
  lastUpdated: string | null;
}

export interface ChannelMeters {
  preampDb: number;
  postHpfDb: number;
  postGateDb: number;
  postEqDb: number;
  postCompDb: number;
  postFaderDb: number;
  gainReductionDb: number;
  gateOpen: boolean;
  clip: boolean;
}

export interface MasterMeters {
  leftDb: number;
  rightDb: number;
  limiterGrDb: number;
  clip: boolean;
  iem1Db: number;
  iem2Db: number;
  wedgeDb: number;
}

export interface GuideFrequencyZone {
  label: string;
  fromHz: number;
  toHz: number;
  action: 'cut' | 'boost' | 'hpf' | 'air';
  note: string;
}

export interface AudioLabState {
  activeTab: ModuleTab;
  isPlaying: boolean;
  panicMuted: boolean;
  bpm: number;
  sourceMode: SignalSourceMode;
  sineFreqHz: number;
  monitorBus: MonitorBusId;
  selectedChannelId: ChannelId;
  selectedBlock: SignalBlockId;
  guideMode: boolean;
  abCompareRef: boolean;
  masterFaderDb: number;
  masterLimiterThresholdDb: number;
  fxReverbReturnDb: number;
  fxDelayReturnDb: number;
  channels: Record<ChannelId, ChannelState>;
  busEqs: Record<'foh' | 'iem1' | 'iem2' | 'wedge', BusEqState>;
  subgroups: Record<SubgroupId, SubgroupState>;
  dcas: Record<DcaId, DcaState>;
  matrices: Record<MatrixId, MatrixState>;
  stage: StageState;
  missionProgress: MissionProgressRecord;
}
