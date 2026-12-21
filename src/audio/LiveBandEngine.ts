import type {
  AudioLabState,
  ChannelId,
  ChannelMeters,
  MasterMeters,
  SubgroupId,
} from '../types/audio';
import {
  VENUE_PRESETS,
  clamp,
  computeListenerAcousticResponse,
  dbToLinear,
  linearToDb,
} from './acousticsMath';
import { CHANNEL_ORDER, REFERENCE_PRO_PATCHES } from '../state/presets';

interface ChannelNodes {
  input: GainNode;
  preamp: GainNode;
  phase: GainNode;
  preampAnalyser: AnalyserNode;
  hpf: BiquadFilterNode;
  hpfAnalyser: AnalyserNode;
  gateGain: GainNode;
  gateAnalyser: AnalyserNode;
  eqBands: BiquadFilterNode[];
  eqAnalyser: AnalyserNode; // Used for post-EQ meter & live RTA!
  compressor: DynamicsCompressorNode;
  makeup: GainNode;
  compAnalyser: AnalyserNode;
  fader: GainNode;
  panner: StereoPannerNode;
  faderAnalyser: AnalyserNode;
  // Send gains (dual pre & post taps for glitch-free switching)
  preSendIem1: GainNode;
  postSendIem1: GainNode;
  preSendIem2: GainNode;
  postSendIem2: GainNode;
  preSendWedge: GainNode;
  postSendWedge: GainNode;
  preSendRev: GainNode;
  postSendRev: GainNode;
  preSendDly: GainNode;
  postSendDly: GainNode;
  pflTap: GainNode;
  // Optional custom audio track buffer
  customBuffer: AudioBuffer | null;
  customSource: AudioBufferSourceNode | null;
  gateOpen: boolean;
}

interface BusEqChain {
  input: GainNode;
  low: BiquadFilterNode;
  mid: BiquadFilterNode;
  high: BiquadFilterNode;
  level: GainNode;
  analyser: AnalyserNode;
}

interface SubgroupNodes {
  input: GainNode;
  comp: DynamicsCompressorNode;
  fader: GainNode;
}

const SMOOTH_TC = 0.015; // 15 ms exponential ramp prevents audible zipper/clicks

function createEmptyChannelMeters(): ChannelMeters {
  return {
    preampDb: -60,
    postHpfDb: -60,
    postGateDb: -60,
    postEqDb: -60,
    postCompDb: -60,
    postFaderDb: -60,
    gainReductionDb: 0,
    gateOpen: true,
    clip: false,
  };
}

/**
 * Click-free procedural multi-track live band synthesizer + complete FOH/IEM digital console DSP router
 * built 100% with native Web Audio API.
 */
export class LiveBandEngine {
  private ctx: AudioContext | null = null;
  private isStarted = false;
  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private lastState: AudioLabState | null = null;

  private channels: Partial<Record<ChannelId, ChannelNodes>> = {};
  private subgroups: Partial<Record<SubgroupId, SubgroupNodes>> = {};
  private busEqs: Partial<Record<'foh' | 'iem1' | 'iem2' | 'wedge', BusEqChain>> = {};

  // FX & Spatializer nodes
  private fxRevInput: GainNode | null = null;
  private fxRevConvolver: ConvolverNode | null = null;
  private fxRevReturn: GainNode | null = null;

  private fxDlyInput: GainNode | null = null;
  private fxDlyNodeL: DelayNode | null = null;
  private fxDlyNodeR: DelayNode | null = null;
  private fxDlyFeedback: GainNode | null = null;
  private fxDlyReturn: GainNode | null = null;

  // Stage Acoustic Spatializer (applied to FOH listening path)
  private fohDirectGain: GainNode | null = null;
  private fohPanner: StereoPannerNode | null = null;
  private fohCombDelay: DelayNode | null = null;
  private fohCombGain: GainNode | null = null;
  private fohTowerDelay: DelayNode | null = null;
  private fohTowerGain: GainNode | null = null;
  private fohRoomConvolver: ConvolverNode | null = null;
  private fohRoomWetGain: GainNode | null = null;
  private lastVenueRt60 = -1;

  // Monitor bus selector gains
  private monFohGain: GainNode | null = null;
  private monIem1Gain: GainNode | null = null;
  private monIem2Gain: GainNode | null = null;
  private monWedgeGain: GainNode | null = null;
  private monPflGain: GainNode | null = null;
  private pflBus: GainNode | null = null;

  // Master safety limiter + output meters + panic mute
  private masterFader: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private safetyHardLimiter: DynamicsCompressorNode | null = null;
  private panicGain: GainNode | null = null;
  private masterSplitter: ChannelSplitterNode | null = null;
  private masterAnalyserL: AnalyserNode | null = null;
  private masterAnalyserR: AnalyserNode | null = null;

  // Calibration signal sources
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private calPinkSource: AudioBufferSourceNode | null = null;
  private calPinkGain: GainNode | null = null;
  private calSineOsc: OscillatorNode | null = null;
  private calSineGain: GainNode | null = null;

  // Reusable scratch buffer for metering
  private meterBuf = new Float32Array(256);

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.noiseBuffer = this.createWhiteNoiseBuffer(ctx, 2.0);
    this.pinkNoiseBuffer = this.createPinkNoiseBuffer(ctx, 4.0);

    // Master Safety Chain
    this.masterFader = ctx.createGain();
    this.masterLimiter = ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -2;
    this.masterLimiter.knee.value = 3;
    this.masterLimiter.ratio.value = 18;
    this.masterLimiter.attack.value = 0.002;
    this.masterLimiter.release.value = 0.09;

    // Unbypassable ear-protection brickwall limiter at -1 dBFS
    this.safetyHardLimiter = ctx.createDynamicsCompressor();
    this.safetyHardLimiter.threshold.value = -1.0;
    this.safetyHardLimiter.knee.value = 0;
    this.safetyHardLimiter.ratio.value = 20;
    this.safetyHardLimiter.attack.value = 0.001;
    this.safetyHardLimiter.release.value = 0.06;

    this.panicGain = ctx.createGain();
    this.panicGain.gain.value = 1.0;

    this.masterSplitter = ctx.createChannelSplitter(2);
    this.masterAnalyserL = this.makeAnalyser(ctx, 256);
    this.masterAnalyserR = this.makeAnalyser(ctx, 256);

    const monitorSum = ctx.createGain();
    monitorSum.connect(this.masterLimiter);
    this.masterLimiter.connect(this.safetyHardLimiter);
    this.safetyHardLimiter.connect(this.panicGain);
    this.panicGain.connect(ctx.destination);

    this.panicGain.connect(this.masterSplitter);
    this.masterSplitter.connect(this.masterAnalyserL, 0);
    this.masterSplitter.connect(this.masterAnalyserR, 1);

    // Monitor Selector Gates
    this.monFohGain = ctx.createGain();
    this.monIem1Gain = ctx.createGain();
    this.monIem2Gain = ctx.createGain();
    this.monWedgeGain = ctx.createGain();
    this.monPflGain = ctx.createGain();

    this.monFohGain.connect(monitorSum);
    this.monIem1Gain.connect(monitorSum);
    this.monIem2Gain.connect(monitorSum);
    this.monWedgeGain.connect(monitorSum);
    this.monPflGain.connect(monitorSum);

    this.pflBus = ctx.createGain();
    this.pflBus.connect(this.monPflGain);

    // Bus EQs (FOH, IEM1, IEM2, Wedge)
    this.busEqs.foh = this.createBusEqChain(ctx);
    this.busEqs.iem1 = this.createBusEqChain(ctx);
    this.busEqs.iem2 = this.createBusEqChain(ctx);
    this.busEqs.wedge = this.createBusEqChain(ctx);

    this.busEqs.iem1.level.connect(this.monIem1Gain);
    this.busEqs.iem2.level.connect(this.monIem2Gain);
    this.busEqs.wedge.level.connect(this.monWedgeGain);

    // FOH Bus -> Master Fader -> Stage Acoustic Spatializer -> monFohGain
    this.busEqs.foh.level.connect(this.masterFader);

    this.fohDirectGain = ctx.createGain();
    this.fohPanner = ctx.createStereoPanner();
    this.fohCombDelay = ctx.createDelay(0.1);
    this.fohCombGain = ctx.createGain();
    this.fohTowerDelay = ctx.createDelay(0.5);
    this.fohTowerGain = ctx.createGain();
    this.fohRoomConvolver = ctx.createConvolver();
    this.fohRoomConvolver.buffer = this.createImpulseResponse(ctx, 1.1, 2.2);
    this.lastVenueRt60 = 1.1;
    this.fohRoomWetGain = ctx.createGain();

    // Direct Main path
    this.masterFader.connect(this.fohDirectGain);
    this.fohDirectGain.connect(this.fohPanner);
    this.fohPanner.connect(this.monFohGain);

    // Comb-filtering reflection tap
    this.fohDirectGain.connect(this.fohCombDelay);
    this.fohCombDelay.connect(this.fohCombGain);
    this.fohCombGain.connect(this.monFohGain);

    // Delay Tower acoustic path (audibly misaligned until aligned!)
    this.masterFader.connect(this.fohTowerDelay);
    this.fohTowerDelay.connect(this.fohTowerGain);
    this.fohTowerGain.connect(this.monFohGain);

    // Room RT60 Convolver path
    this.masterFader.connect(this.fohRoomConvolver);
    this.fohRoomConvolver.connect(this.fohRoomWetGain);
    this.fohRoomWetGain.connect(this.monFohGain);

    // FX 1: Plate/Hall Reverb
    this.fxRevInput = ctx.createGain();
    this.fxRevConvolver = ctx.createConvolver();
    this.fxRevConvolver.buffer = this.createImpulseResponse(ctx, 1.75, 2.6);
    this.fxRevReturn = ctx.createGain();
    this.fxRevInput.connect(this.fxRevConvolver);
    this.fxRevConvolver.connect(this.fxRevReturn);
    this.fxRevReturn.connect(this.busEqs.foh.input);

    // FX 2: Stereo Tempo Delay
    this.fxDlyInput = ctx.createGain();
    this.fxDlyNodeL = ctx.createDelay(1.0);
    this.fxDlyNodeR = ctx.createDelay(1.0);
    this.fxDlyNodeL.delayTime.value = 0.258; // ~1/8 note at 116 BPM
    this.fxDlyNodeR.delayTime.value = 0.388; // ~dotted 1/8
    this.fxDlyFeedback = ctx.createGain();
    this.fxDlyFeedback.gain.value = 0.34;
    this.fxDlyReturn = ctx.createGain();

    const dlyPanL = ctx.createStereoPanner();
    dlyPanL.pan.value = -0.55;
    const dlyPanR = ctx.createStereoPanner();
    dlyPanR.pan.value = 0.55;

    this.fxDlyInput.connect(this.fxDlyNodeL);
    this.fxDlyInput.connect(this.fxDlyNodeR);
    this.fxDlyNodeL.connect(dlyPanL);
    this.fxDlyNodeR.connect(dlyPanR);
    this.fxDlyNodeL.connect(this.fxDlyFeedback);
    this.fxDlyFeedback.connect(this.fxDlyNodeR);
    dlyPanL.connect(this.fxDlyReturn);
    dlyPanR.connect(this.fxDlyReturn);
    this.fxDlyReturn.connect(this.busEqs.foh.input);

    // Subgroups (Batería, Instrumentos, Voces)
    const subgroupIds: SubgroupId[] = ['drums', 'instruments', 'vocals'];
    for (const sid of subgroupIds) {
      const input = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 3;
      comp.attack.value = 0.01;
      comp.release.value = 0.14;
      const fader = ctx.createGain();
      input.connect(comp);
      comp.connect(fader);
      fader.connect(this.busEqs.foh.input);
      this.subgroups[sid] = { input, comp, fader };
    }

    // 6 Channels with full Signal Chain
    for (const cid of CHANNEL_ORDER) {
      this.channels[cid] = this.createChannelNodes(ctx, cid);
    }

    // Calibration sources (routed cleanly into Vocal channel or FOH direct)
    this.calPinkGain = ctx.createGain();
    this.calPinkGain.gain.value = 0;
    this.calPinkGain.connect(this.busEqs.foh.input);
    this.calPinkGain.connect(this.busEqs.iem1.input);
    this.calPinkGain.connect(this.busEqs.wedge.input);

    this.calPinkSource = ctx.createBufferSource();
    this.calPinkSource.buffer = this.pinkNoiseBuffer;
    this.calPinkSource.loop = true;
    this.calPinkSource.connect(this.calPinkGain);
    this.calPinkSource.start();

    this.calSineGain = ctx.createGain();
    this.calSineGain.gain.value = 0;
    this.calSineGain.connect(this.busEqs.foh.input);
    this.calSineGain.connect(this.busEqs.iem1.input);
    this.calSineGain.connect(this.busEqs.wedge.input);

    this.calSineOsc = ctx.createOscillator();
    this.calSineOsc.type = 'sine';
    this.calSineOsc.frequency.value = 1000;
    this.calSineOsc.connect(this.calSineGain);
    this.calSineOsc.start();

    return ctx;
  }

  private makeAnalyser(ctx: AudioContext, fftSize = 256): AnalyserNode {
    const a = ctx.createAnalyser();
    a.fftSize = fftSize;
    a.smoothingTimeConstant = 0.78;
    return a;
  }

  private createBusEqChain(ctx: AudioContext): BusEqChain {
    const input = ctx.createGain();
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 100;
    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 2500;
    mid.Q.value = 1.6;
    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 8000;
    const level = ctx.createGain();
    const analyser = this.makeAnalyser(ctx, 256);

    input.connect(low);
    low.connect(mid);
    mid.connect(high);
    high.connect(level);
    level.connect(analyser);

    return { input, low, mid, high, level, analyser };
  }

  private createChannelNodes(ctx: AudioContext, cid: ChannelId): ChannelNodes {
    const input = ctx.createGain();
    const preamp = ctx.createGain();
    const phase = ctx.createGain();
    const preampAnalyser = this.makeAnalyser(ctx, 256);

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 20;
    hpf.Q.value = 0.707;
    const hpfAnalyser = this.makeAnalyser(ctx, 256);

    const gateGain = ctx.createGain();
    const gateAnalyser = this.makeAnalyser(ctx, 256);

    const eqTypes: BiquadFilterType[] = ['lowshelf', 'peaking', 'peaking', 'highshelf'];
    const eqBands = eqTypes.map((t) => {
      const f = ctx.createBiquadFilter();
      f.type = t;
      f.gain.value = 0;
      return f;
    });
    // Larger FFT on post-EQ analyser for sharp live RTA visualization
    const eqAnalyser = this.makeAnalyser(ctx, 2048);

    const compressor = ctx.createDynamicsCompressor();
    const makeup = ctx.createGain();
    const compAnalyser = this.makeAnalyser(ctx, 256);

    const fader = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const faderAnalyser = this.makeAnalyser(ctx, 256);

    const preSendIem1 = ctx.createGain();
    const postSendIem1 = ctx.createGain();
    const preSendIem2 = ctx.createGain();
    const postSendIem2 = ctx.createGain();
    const preSendWedge = ctx.createGain();
    const postSendWedge = ctx.createGain();
    const preSendRev = ctx.createGain();
    const postSendRev = ctx.createGain();
    const preSendDly = ctx.createGain();
    const postSendDly = ctx.createGain();
    const pflTap = ctx.createGain();
    pflTap.gain.value = 0;

    // Wire serial channel signal chain
    input.connect(preamp);
    preamp.connect(phase);
    phase.connect(preampAnalyser);

    phase.connect(hpf);
    hpf.connect(hpfAnalyser);

    hpf.connect(gateGain);
    gateGain.connect(gateAnalyser);

    gateGain.connect(eqBands[0]);
    eqBands[0].connect(eqBands[1]);
    eqBands[1].connect(eqBands[2]);
    eqBands[2].connect(eqBands[3]);
    eqBands[3].connect(eqAnalyser);

    eqBands[3].connect(compressor);
    compressor.connect(makeup);
    makeup.connect(compAnalyser);

    // Pre-fader taps (after compressor/makeup, before channel fader!)
    makeup.connect(preSendIem1);
    makeup.connect(preSendIem2);
    makeup.connect(preSendWedge);
    makeup.connect(preSendRev);
    makeup.connect(preSendDly);
    makeup.connect(pflTap);

    // Fader & Pan
    makeup.connect(fader);
    fader.connect(panner);
    panner.connect(faderAnalyser);

    // Post-fader taps
    fader.connect(postSendIem1);
    fader.connect(postSendIem2);
    fader.connect(postSendWedge);
    fader.connect(postSendRev);
    fader.connect(postSendDly);

    // Connect sends to respective buses
    preSendIem1.connect(this.busEqs.iem1!.input);
    postSendIem1.connect(this.busEqs.iem1!.input);
    preSendIem2.connect(this.busEqs.iem2!.input);
    postSendIem2.connect(this.busEqs.iem2!.input);
    preSendWedge.connect(this.busEqs.wedge!.input);
    postSendWedge.connect(this.busEqs.wedge!.input);
    preSendRev.connect(this.fxRevInput!);
    postSendRev.connect(this.fxRevInput!);
    preSendDly.connect(this.fxDlyInput!);
    postSendDly.connect(this.fxDlyInput!);
    pflTap.connect(this.pflBus!);

    // Route channel panner to its assigned Subgroup
    const sgId: SubgroupId =
      cid === 'kick' || cid === 'snare'
        ? 'drums'
        : cid === 'bass' || cid === 'keys'
          ? 'instruments'
          : 'vocals';
    panner.connect(this.subgroups[sgId]!.input);

    return {
      input,
      preamp,
      phase,
      preampAnalyser,
      hpf,
      hpfAnalyser,
      gateGain,
      gateAnalyser,
      eqBands,
      eqAnalyser,
      compressor,
      makeup,
      compAnalyser,
      fader,
      panner,
      faderAnalyser,
      preSendIem1,
      postSendIem1,
      preSendIem2,
      postSendIem2,
      preSendWedge,
      postSendWedge,
      preSendRev,
      postSendRev,
      preSendDly,
      postSendDly,
      pflTap,
      customBuffer: null,
      customSource: null,
      gateOpen: true,
    };
  }

  public async setPlaying(play: boolean, state: AudioLabState): Promise<void> {
    this.lastState = state;
    if (play) {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      this.syncState(state);
      if (!this.isStarted) {
        this.isStarted = true;
        this.nextStepTime = ctx.currentTime + 0.06;
        this.startCustomTracks();
        this.schedulerTimer = window.setInterval(() => this.schedulerTick(), 25);
      }
    } else {
      this.isStarted = false;
      if (this.schedulerTimer !== null) {
        window.clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
      this.stopCustomTracks();
      if (this.ctx) {
        const now = this.ctx.currentTime;
        this.calPinkGain?.gain.setTargetAtTime(0, now, SMOOTH_TC);
        this.calSineGain?.gain.setTargetAtTime(0, now, SMOOTH_TC);
      }
    }
  }

  public async loadCustomTrack(channelId: ChannelId, file: File): Promise<boolean> {
    try {
      const ctx = this.ensureContext();
      const arr = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      const node = this.channels[channelId];
      if (!node) return false;
      this.stopSingleCustomTrack(node);
      node.customBuffer = decoded;
      if (this.isStarted) {
        this.startSingleCustomTrack(node);
      }
      return true;
    } catch {
      return false;
    }
  }

  public clearCustomTrack(channelId: ChannelId): void {
    const node = this.channels[channelId];
    if (!node) return;
    this.stopSingleCustomTrack(node);
    node.customBuffer = null;
  }

  private startCustomTracks(): void {
    for (const cid of CHANNEL_ORDER) {
      const node = this.channels[cid];
      if (node && node.customBuffer) {
        this.startSingleCustomTrack(node);
      }
    }
  }

  private startSingleCustomTrack(node: ChannelNodes): void {
    if (!this.ctx || !node.customBuffer) return;
    this.stopSingleCustomTrack(node);
    const src = this.ctx.createBufferSource();
    src.buffer = node.customBuffer;
    src.loop = true;
    src.connect(node.input);
    src.start();
    node.customSource = src;
  }

  private stopCustomTracks(): void {
    for (const cid of CHANNEL_ORDER) {
      const node = this.channels[cid];
      if (node) this.stopSingleCustomTrack(node);
    }
  }

  private stopSingleCustomTrack(node: ChannelNodes): void {
    if (node.customSource) {
      try {
        node.customSource.stop();
        node.customSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      node.customSource = null;
    }
  }

  public syncState(state: AudioLabState): void {
    this.lastState = state;
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Panic mute safety ramp
    this.panicGain?.gain.setTargetAtTime(state.panicMuted ? 0 : 1, now, 0.008);

    // Calibration sources (only active when playing)
    const playActive = state.isPlaying && !state.panicMuted;
    const pinkTarget = playActive && state.sourceMode === 'pink_noise' ? 0.24 : 0;
    const sineTarget = playActive && state.sourceMode === 'sine' ? 0.2 : 0;
    this.calPinkGain?.gain.setTargetAtTime(pinkTarget, now, SMOOTH_TC);
    this.calSineGain?.gain.setTargetAtTime(sineTarget, now, SMOOTH_TC);
    this.calSineOsc?.frequency.setTargetAtTime(clamp(state.sineFreqHz, 20, 16000), now, SMOOTH_TC);

    // Check if any channel has solo active
    const anySolo = CHANNEL_ORDER.some((cid) => state.channels[cid].solo);

    // Update each channel DSP parameters smoothly
    for (const cid of CHANNEL_ORDER) {
      const ch = state.channels[cid];
      const nodes = this.channels[cid];
      if (!nodes) continue;

      const useRef = state.abCompareRef && state.selectedChannelId === cid;
      const refPatch = REFERENCE_PRO_PATCHES[cid];

      const hpfEnabled = useRef ? refPatch.hpfEnabled : ch.hpfEnabled;
      const hpfFreq = useRef ? refPatch.hpfFreq : ch.hpfFreq;
      const eqEnabled = useRef ? refPatch.eqEnabled : ch.eqEnabled;
      const eqBands = useRef ? refPatch.eqBands : ch.eqBands;
      const compEnabled = useRef ? refPatch.compEnabled : ch.compEnabled;
      const compThreshold = useRef ? refPatch.compThreshold : ch.compThreshold;
      const compRatio = useRef ? refPatch.compRatio : ch.compRatio;
      const compAttackMs = useRef ? refPatch.compAttackMs : ch.compAttackMs;
      const compReleaseMs = useRef ? refPatch.compReleaseMs : ch.compReleaseMs;
      const compMakeupDb = useRef ? refPatch.compMakeupDb : ch.compMakeupDb;

      nodes.preamp.gain.setTargetAtTime(dbToLinear(ch.preampGainDb), now, SMOOTH_TC);
      nodes.phase.gain.setTargetAtTime(ch.phaseInvert ? -1 : 1, now, SMOOTH_TC);

      nodes.hpf.frequency.setTargetAtTime(hpfEnabled ? clamp(hpfFreq, 20, 400) : 12, now, SMOOTH_TC);

      eqBands.forEach((band, idx) => {
        const bNode = nodes.eqBands[idx];
        if (!bNode) return;
        bNode.frequency.setTargetAtTime(clamp(band.freq, 20, 18000), now, SMOOTH_TC);
        bNode.Q.setTargetAtTime(clamp(band.q, 0.3, 12), now, SMOOTH_TC);
        bNode.gain.setTargetAtTime(eqEnabled ? clamp(band.gain, -18, 18) : 0, now, SMOOTH_TC);
      });

      if (compEnabled) {
        nodes.compressor.threshold.setTargetAtTime(clamp(compThreshold, -48, 0), now, SMOOTH_TC);
        nodes.compressor.ratio.setTargetAtTime(clamp(compRatio, 1, 20), now, SMOOTH_TC);
        nodes.compressor.attack.setTargetAtTime(clamp(compAttackMs / 1000, 0.001, 0.2), now, SMOOTH_TC);
        nodes.compressor.release.setTargetAtTime(clamp(compReleaseMs / 1000, 0.02, 1.0), now, SMOOTH_TC);
        nodes.makeup.gain.setTargetAtTime(dbToLinear(compMakeupDb), now, SMOOTH_TC);
      } else {
        nodes.compressor.threshold.setTargetAtTime(0, now, SMOOTH_TC);
        nodes.compressor.ratio.setTargetAtTime(1, now, SMOOTH_TC);
        nodes.makeup.gain.setTargetAtTime(1, now, SMOOTH_TC);
      }

      // Remote DCA multiplier + channel mute/solo
      const dca = state.dcas[ch.dca];
      const dcaGain = dca && !dca.mute ? dbToLinear(dca.faderDb) : 0;
      const audible = !ch.mute && (!anySolo || ch.solo);
      const faderLin = audible ? dbToLinear(ch.faderDb) * dcaGain : 0;

      nodes.fader.gain.setTargetAtTime(faderLin, now, SMOOTH_TC);
      nodes.panner.pan.setTargetAtTime(clamp(ch.pan, -1, 1), now, SMOOTH_TC);

      // Aux Sends (Pre vs Post Fader)
      const setSend = (
        preNode: GainNode,
        postNode: GainNode,
        level: number,
        mode: 'pre' | 'post'
      ) => {
        const eff = ch.mute ? 0 : level;
        preNode.gain.setTargetAtTime(mode === 'pre' ? eff : 0, now, SMOOTH_TC);
        postNode.gain.setTargetAtTime(mode === 'post' ? eff : 0, now, SMOOTH_TC);
      };

      setSend(nodes.preSendIem1, nodes.postSendIem1, ch.sends.iem1, ch.sendModes.iem1);
      setSend(nodes.preSendIem2, nodes.postSendIem2, ch.sends.iem2, ch.sendModes.iem2);
      setSend(nodes.preSendWedge, nodes.postSendWedge, ch.sends.wedge, ch.sendModes.wedge);
      setSend(nodes.preSendRev, nodes.postSendRev, ch.sends.fxReverb, ch.sendModes.fxReverb);
      setSend(nodes.preSendDly, nodes.postSendDly, ch.sends.fxDelay, ch.sendModes.fxDelay);

      // Solo PFL tap (listens pre-fader to selected channel)
      nodes.pflTap.gain.setTargetAtTime(state.selectedChannelId === cid ? 1.0 : 0, now, SMOOTH_TC);
    }

    // Subgroups
    for (const sid of ['drums', 'instruments', 'vocals'] as SubgroupId[]) {
      const sg = state.subgroups[sid];
      const sNode = this.subgroups[sid];
      if (!sNode) continue;
      sNode.comp.threshold.setTargetAtTime(sg.compEnabled ? sg.compThreshold : 0, now, SMOOTH_TC);
      sNode.comp.ratio.setTargetAtTime(sg.compEnabled ? sg.compRatio : 1, now, SMOOTH_TC);
      sNode.fader.gain.setTargetAtTime(sg.mute ? 0 : dbToLinear(sg.faderDb), now, SMOOTH_TC);
    }

    // FX Returns
    this.fxRevReturn?.gain.setTargetAtTime(dbToLinear(state.fxReverbReturnDb), now, SMOOTH_TC);
    this.fxDlyReturn?.gain.setTargetAtTime(dbToLinear(state.fxDelayReturnDb), now, SMOOTH_TC);

    // Bus EQs
    for (const bid of ['foh', 'iem1', 'iem2', 'wedge'] as const) {
      const bState = state.busEqs[bid];
      const bNodes = this.busEqs[bid];
      if (!bNodes) continue;
      bNodes.low.gain.setTargetAtTime(bState.enabled ? bState.lowGain : 0, now, SMOOTH_TC);
      bNodes.mid.frequency.setTargetAtTime(clamp(bState.midFreq, 200, 8000), now, SMOOTH_TC);
      bNodes.mid.Q.setTargetAtTime(clamp(bState.midQ, 0.5, 12), now, SMOOTH_TC);
      bNodes.mid.gain.setTargetAtTime(bState.enabled ? bState.midGain : 0, now, SMOOTH_TC);
      bNodes.high.gain.setTargetAtTime(bState.enabled ? bState.highGain : 0, now, SMOOTH_TC);
      bNodes.level.gain.setTargetAtTime(dbToLinear(bState.levelDb), now, SMOOTH_TC);
    }

    // Master Fader + Matrix FOH level + Limiter
    const fohMatrix = state.matrices.foh;
    const fohMatrixLin = fohMatrix.mute ? 0 : dbToLinear(fohMatrix.levelDb);
    this.masterFader?.gain.setTargetAtTime(
      dbToLinear(state.masterFaderDb) * fohMatrixLin,
      now,
      SMOOTH_TC
    );
    this.masterLimiter?.threshold.setTargetAtTime(
      fohMatrix.limiterEnabled ? clamp(state.masterLimiterThresholdDb, -18, 0) : 0,
      now,
      SMOOTH_TC
    );
    this.masterLimiter?.ratio.setTargetAtTime(fohMatrix.limiterEnabled ? 18 : 1, now, SMOOTH_TC);

    // Monitor Listening Point Selector
    this.monFohGain?.gain.setTargetAtTime(state.monitorBus === 'foh' ? 1 : 0, now, SMOOTH_TC);
    this.monIem1Gain?.gain.setTargetAtTime(state.monitorBus === 'iem1' ? 1 : 0, now, SMOOTH_TC);
    this.monIem2Gain?.gain.setTargetAtTime(state.monitorBus === 'iem2' ? 1 : 0, now, SMOOTH_TC);
    this.monWedgeGain?.gain.setTargetAtTime(state.monitorBus === 'wedge' ? 1 : 0, now, SMOOTH_TC);
    this.monPflGain?.gain.setTargetAtTime(state.monitorBus === 'pfl' ? 1 : 0, now, SMOOTH_TC);

    // Acoustic Stage Spatializer synced to Module 1 Listener + Venue + Delay Towers
    const venue = VENUE_PRESETS[state.stage.venueId];
    const ac = computeListenerAcousticResponse(
      state.stage.elements,
      venue,
      state.stage.subConfig,
      state.stage.delayTowerMs,
      state.stage.haasOffsetMs
    );

    const delayMatrix = state.matrices.delays;
    const delayMatrixLin = delayMatrix.mute ? 0 : dbToLinear(delayMatrix.levelDb);

    this.fohDirectGain?.gain.setTargetAtTime(ac.directGain, now, SMOOTH_TC);
    this.fohPanner?.pan.setTargetAtTime(ac.stereoPan, now, SMOOTH_TC);
    this.fohCombDelay?.delayTime.setTargetAtTime(ac.combDelaySec, now, 0.02);
    this.fohCombGain?.gain.setTargetAtTime(ac.combMix * ac.directGain, now, SMOOTH_TC);
    this.fohTowerDelay?.delayTime.setTargetAtTime(ac.towerAudioDelaySec, now, 0.025);
    this.fohTowerGain?.gain.setTargetAtTime(
      ac.towerAudibleGain * delayMatrixLin,
      now,
      SMOOTH_TC
    );
    this.fohRoomWetGain?.gain.setTargetAtTime(ac.reverbWet * 0.65, now, 0.04);

    if (Math.abs(venue.rt60Sec - this.lastVenueRt60) > 0.15 && this.fohRoomConvolver) {
      this.fohRoomConvolver.buffer = this.createImpulseResponse(ctx, venue.rt60Sec, 2.4);
      this.lastVenueRt60 = venue.rt60Sec;
    }
  }

  /**
   * Lookahead 16th-note musical sequencer (116 BPM) + Impulse generator
   */
  private schedulerTick(): void {
    if (!this.ctx || !this.isStarted || !this.lastState) return;
    const lookahead = 0.12;
    const stepDur = 60 / this.lastState.bpm / 4; // 16th note

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.currentStep = (this.currentStep + 1) % 32; // 2-bar musical phrase
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.lastState) return;
    const mode = this.lastState.sourceMode;

    if (mode === 'impulse') {
      // Crisp 1-beat impulse pulse every 8 sixteenth-notes (~1 Hz) for delay/phase auditioning
      if (step % 8 === 0) {
        this.triggerImpulse(time);
      }
      return;
    }

    if (mode !== 'band') return;

    // 1. KICK (tight live pop/funk pattern)
    const kickSteps = [0, 6, 8, 10, 16, 22, 24, 28];
    if (kickSteps.includes(step) && !this.channels.kick?.customBuffer) {
      this.triggerKick(time, step === 0 || step === 16 ? 1.0 : 0.88);
    }

    // 2. SNARE + HI-HAT
    if (!this.channels.snare?.customBuffer) {
      const snareSteps = [4, 12, 20, 28];
      if (snareSteps.includes(step)) {
        this.triggerSnare(time, 0.92);
      } else if (step === 15 || step === 31) {
        this.triggerSnare(time, 0.35); // ghost note
      }
      // 16th-note hi-hat groove
      const isOpenHat = step === 14 || step === 30;
      const accent = step % 4 === 0 ? 0.34 : step % 2 === 0 ? 0.22 : 0.14;
      this.triggerHiHat(time, accent, isOpenHat ? 0.16 : 0.045);
    }

    // 3. ELECTRIC BASS (D minor -> Bb -> G -> A groove locked to Kick)
    if (!this.channels.bass?.customBuffer) {
      const bassMap: Record<number, { freq: number; dur: number }> = {
        0: { freq: 73.42, dur: 0.35 }, // D2
        6: { freq: 73.42, dur: 0.22 }, // D2
        8: { freq: 87.31, dur: 0.25 }, // F2
        10: { freq: 98.0, dur: 0.32 }, // G2
        14: { freq: 110.0, dur: 0.2 }, // A2
        16: { freq: 58.27, dur: 0.38 }, // Bb1
        22: { freq: 65.41, dur: 0.22 }, // C2
        24: { freq: 73.42, dur: 0.28 }, // D2
        28: { freq: 55.0, dur: 0.38 }, // A1
      };
      const bNote = bassMap[step];
      if (bNote) {
        this.triggerBass(time, bNote.freq, bNote.dur);
      }
    }

    // 4. KEYS / GUITAR CHORD COMPING (Dm9 -> Bbmaj7 -> Gm7 -> A7)
    if (!this.channels.keys?.customBuffer) {
      if (step === 0 || step === 6) {
        this.triggerKeysChord(time, [293.66, 349.23, 440.0, 523.25, 659.25], step === 0 ? 0.52 : 0.28);
      } else if (step === 8 || step === 14) {
        this.triggerKeysChord(time, [233.08, 293.66, 349.23, 440.0], 0.45);
      } else if (step === 16 || step === 22) {
        this.triggerKeysChord(time, [196.0, 293.66, 349.23, 466.16], 0.48);
      } else if (step === 24 || step === 28) {
        this.triggerKeysChord(time, [220.0, 277.18, 329.63, 392.0], 0.44);
      }
    }

    // 5. LEAD VOCAL (Expressive Formant Synth Phrase in 150Hz–6kHz)
    if (!this.channels.vocal?.customBuffer) {
      const vocalPhrase: Record<
        number,
        { freq: number; dur: number; vowel: 'a' | 'e' | 'i' | 'o'; sibilance?: boolean }
      > = {
        0: { freq: 293.66, dur: stepDur * 3.4, vowel: 'a', sibilance: true }, // D4
        4: { freq: 349.23, dur: stepDur * 2.5, vowel: 'e' }, // F4
        7: { freq: 329.63, dur: stepDur * 2.6, vowel: 'o' }, // E4
        10: { freq: 293.66, dur: stepDur * 4.0, vowel: 'a' }, // D4
        16: { freq: 349.23, dur: stepDur * 3.0, vowel: 'i', sibilance: true }, // F4
        20: { freq: 392.0, dur: stepDur * 2.8, vowel: 'a' }, // G4
        24: { freq: 440.0, dur: stepDur * 3.5, vowel: 'o', sibilance: true }, // A4
        28: { freq: 329.63, dur: stepDur * 3.4, vowel: 'e' }, // E4
      };
      const vNote = vocalPhrase[step];
      if (vNote) {
        this.triggerLeadVocal(time, vNote.freq, vNote.dur, vNote.vowel, Boolean(vNote.sibilance));
      }
    }

    // 6. CHOIR / AMBIENCE PAD (Stereo harmonic bed on bar downbeats)
    if (!this.channels.choir?.customBuffer) {
      if (step === 0) {
        this.triggerChoirPad(time, [293.66, 440.0, 523.25], stepDur * 15.2);
      } else if (step === 16) {
        this.triggerChoirPad(time, [233.08, 349.23, 440.0], stepDur * 15.2);
      }
    }
  }

  private triggerImpulse(time: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.busEqs.foh) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1800, time);
    osc.frequency.exponentialRampToValueAtTime(120, time + 0.008);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.7, time + 0.0008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.012);
    osc.connect(g);
    g.connect(this.busEqs.foh.input);
    osc.start(time);
    osc.stop(time + 0.016);
  }

  private triggerKick(time: number, vel: number): void {
    const ctx = this.ctx;
    const dest = this.channels.kick?.input;
    if (!ctx || !dest) return;

    // Sub punch body
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(142, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.065);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.24);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.72 * vel, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.3);

    // Beater click transient around 3.6 kHz
    if (this.noiseBuffer) {
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3600;
      bp.Q.value = 1.6;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.32 * vel, time);
      cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(dest);
      click.start(time);
      click.stop(time + 0.03);
    }
  }

  private triggerSnare(time: number, vel: number): void {
    const ctx = this.ctx;
    const dest = this.channels.snare?.input;
    if (!ctx || !dest) return;

    // Resonant shell body (195 Hz)
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, time);
    body.frequency.exponentialRampToValueAtTime(165, time + 0.08);
    bg.gain.setValueAtTime(0.45 * vel, time);
    bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    body.connect(bg);
    bg.connect(dest);
    body.start(time);
    body.stop(time + 0.16);

    // Snare wires noise burst
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1400;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.5 * vel, time);
      ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.19);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(dest);
      noise.start(time);
      noise.stop(time + 0.21);
    }
  }

  private triggerHiHat(time: number, vel: number, dur: number): void {
    const ctx = this.ctx;
    const dest = this.channels.snare?.input;
    if (!ctx || !dest || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + dur + 0.015);
  }

  private triggerBass(time: number, freq: number, dur: number): void {
    const ctx = this.ctx;
    const dest = this.channels.bass?.input;
    if (!ctx || !dest) return;

    const oscSub = ctx.createOscillator();
    const oscHarm = ctx.createOscillator();
    oscSub.type = 'sine';
    oscHarm.type = 'sawtooth';
    oscSub.frequency.setValueAtTime(freq, time);
    oscHarm.frequency.setValueAtTime(freq, time);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1150, time);
    lp.frequency.exponentialRampToValueAtTime(420, time + dur * 0.75);
    lp.Q.value = 1.8;

    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.28;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.46, time + 0.01);
    env.gain.setTargetAtTime(0.32, time + 0.06, 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    oscSub.connect(env);
    oscHarm.connect(lp);
    lp.connect(harmGain);
    harmGain.connect(env);
    env.connect(dest);

    oscSub.start(time);
    oscHarm.start(time);
    oscSub.stop(time + dur + 0.03);
    oscHarm.stop(time + dur + 0.03);
  }

  private triggerKeysChord(time: number, freqs: number[], dur: number): void {
    const ctx = this.ctx;
    const dest = this.channels.keys?.input;
    if (!ctx || !dest) return;

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, time);
    chordGain.gain.linearRampToValueAtTime(0.24 / Math.sqrt(freqs.length), time + 0.012);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, time);
    lp.frequency.exponentialRampToValueAtTime(1400, time + dur);

    lp.connect(chordGain);
    chordGain.connect(dest);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.value = (idx - 1.5) * 4.5;
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    });
  }

  private triggerLeadVocal(
    time: number,
    freq: number,
    dur: number,
    vowel: 'a' | 'e' | 'i' | 'o',
    sibilance: boolean
  ): void {
    const ctx = this.ctx;
    const dest = this.channels.vocal?.input;
    if (!ctx || !dest) return;

    // Glottal harmonic source with natural vibrato
    const glottis = ctx.createOscillator();
    glottis.type = 'sawtooth';
    glottis.frequency.setValueAtTime(freq, time);

    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 5.4;
    vibGain.gain.value = 3.2;
    vib.connect(vibGain);
    vibGain.connect(glottis.frequency);

    const formants: Record<'a' | 'e' | 'i' | 'o', [number, number, number]> = {
      a: [730, 1090, 2650],
      e: [530, 1840, 2550],
      i: [340, 2250, 3050],
      o: [500, 880, 2450],
    };
    const [f1, f2, f3] = formants[vowel];

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.36, time + 0.045);
    env.gain.setValueAtTime(0.32, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    env.connect(dest);

    const weights = [1.0, 0.72, 0.42];
    [f1, f2, f3].forEach((ff, idx) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = ff;
      bp.Q.value = idx === 0 ? 5.5 : 7.5;
      const fg = ctx.createGain();
      fg.gain.value = weights[idx];
      glottis.connect(bp);
      bp.connect(fg);
      fg.connect(env);
    });

    glottis.start(time);
    vib.start(time);
    glottis.stop(time + dur + 0.04);
    vib.stop(time + dur + 0.04);

    // Controlled sibilant consonant puff around 6.4 kHz for practicing de-essing/presence
    if (sibilance && this.noiseBuffer) {
      const sib = ctx.createBufferSource();
      sib.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 6400;
      bp.Q.value = 3.2;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, time);
      sg.gain.linearRampToValueAtTime(0.14, time + 0.015);
      sg.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);
      sib.connect(bp);
      bp.connect(sg);
      sg.connect(dest);
      sib.start(time);
      sib.stop(time + 0.08);
    }
  }

  private triggerChoirPad(time: number, freqs: number[], dur: number): void {
    const ctx = this.ctx;
    const dest = this.channels.choir?.input;
    if (!ctx || !dest) return;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.16, time + 0.35);
    env.gain.setValueAtTime(0.14, time + dur - 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 950;
    bp.Q.value = 1.6;
    bp.connect(env);
    env.connect(dest);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.value = (idx - 1) * 9;
      osc.connect(bp);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    });
  }

  /**
   * Reads live meters & executes real-time Noise Gate envelope tracking
   */
  public readMetersAndProcessGates(): {
    channels: Record<ChannelId, ChannelMeters>;
    master: MasterMeters;
  } {
    const chMeters = {} as Record<ChannelId, ChannelMeters>;

    for (const cid of CHANNEL_ORDER) {
      const nodes = this.channels[cid];
      const chState = this.lastState?.channels[cid];
      if (!nodes || !this.ctx) {
        chMeters[cid] = createEmptyChannelMeters();
        continue;
      }

      const preampDb = this.readAnalyserDb(nodes.preampAnalyser);
      const postHpfDb = this.readAnalyserDb(nodes.hpfAnalyser);

      // Dynamic Noise Gate processor driven by post-HPF RMS level
      if (chState && chState.gateEnabled) {
        const shouldOpen = postHpfDb >= chState.gateThreshold;
        nodes.gateOpen = shouldOpen;
        const targetGain = shouldOpen ? 1.0 : dbToLinear(chState.gateRange);
        nodes.gateGain.gain.setTargetAtTime(
          targetGain,
          this.ctx.currentTime,
          shouldOpen ? 0.006 : 0.055
        );
      } else {
        nodes.gateOpen = true;
        nodes.gateGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.015);
      }

      const postGateDb = this.readAnalyserDb(nodes.gateAnalyser);
      const postEqDb = this.readAnalyserDb(nodes.eqAnalyser);
      const postCompDb = this.readAnalyserDb(nodes.compAnalyser);
      const postFaderDb = this.readAnalyserDb(nodes.faderAnalyser);
      const gr = Math.abs(Math.min(0, nodes.compressor.reduction));

      chMeters[cid] = {
        preampDb,
        postHpfDb,
        postGateDb,
        postEqDb,
        postCompDb,
        postFaderDb,
        gainReductionDb: Math.round(gr * 10) / 10,
        gateOpen: nodes.gateOpen,
        clip: preampDb > -1.0 || postFaderDb > -0.8,
      };
    }

    const leftDb = this.masterAnalyserL ? this.readAnalyserDb(this.masterAnalyserL) : -60;
    const rightDb = this.masterAnalyserR ? this.readAnalyserDb(this.masterAnalyserR) : -60;
    const limiterGrDb = this.masterLimiter
      ? Math.round(Math.abs(Math.min(0, this.masterLimiter.reduction)) * 10) / 10
      : 0;

    return {
      channels: chMeters,
      master: {
        leftDb,
        rightDb,
        limiterGrDb,
        clip: leftDb > -0.6 || rightDb > -0.6,
        iem1Db: this.busEqs.iem1 ? this.readAnalyserDb(this.busEqs.iem1.analyser) : -60,
        iem2Db: this.busEqs.iem2 ? this.readAnalyserDb(this.busEqs.iem2.analyser) : -60,
        wedgeDb: this.busEqs.wedge ? this.readAnalyserDb(this.busEqs.wedge.analyser) : -60,
      },
    };
  }

  public getChannelRtaData(channelId: ChannelId, outArray: Float32Array<ArrayBuffer>): boolean {
    const nodes = this.channels[channelId];
    if (!nodes || !this.ctx || !this.isStarted) return false;
    nodes.eqAnalyser.getFloatFrequencyData(outArray);
    return true;
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  private readAnalyserDb(analyser: AnalyserNode): number {
    analyser.getFloatTimeDomainData(this.meterBuf);
    let sumSq = 0;
    for (let i = 0; i < this.meterBuf.length; i++) {
      const s = this.meterBuf[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / this.meterBuf.length);
    return clamp(Math.round(linearToDb(rms + 0.00001) * 10) / 10, -60, 3);
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    return buf;
  }

  private createImpulseResponse(ctx: AudioContext, rt60Sec: number, decayCurve: number): AudioBuffer {
    const dur = clamp(rt60Sec, 0.25, 3.2);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decayCurve);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return buf;
  }

  public dispose(): void {
    this.isStarted = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.stopCustomTracks();
    try {
      this.calPinkSource?.stop();
      this.calSineOsc?.stop();
    } catch {
      // Ignore
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
