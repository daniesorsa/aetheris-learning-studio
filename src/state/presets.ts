import type {
  AudioLabState,
  ChannelId,
  ChannelState,
  EqBand,
  GuideFrequencyZone,
  MissionProgressRecord,
} from '../types/audio';
import { VENUE_PRESETS, createDefaultStageElements } from '../audio/acousticsMath';

export const CHANNEL_ORDER: ChannelId[] = ['kick', 'snare', 'bass', 'keys', 'vocal', 'choir'];

export const CHANNEL_GUIDE_ZONES: Record<ChannelId, GuideFrequencyZone[]> = {
  kick: [
    { label: 'HPF <35Hz', fromHz: 20, toHz: 35, action: 'hpf', note: 'Limpia energía subsónica que roba headroom.' },
    { label: 'Punch 60–80Hz', fromHz: 55, toHz: 90, action: 'boost', note: 'Peso físico y golpe en subwoofers.' },
    { label: 'Cartón 250–400Hz', fromHz: 240, toHz: 420, action: 'cut', note: 'Recorta resonancia acartonada y abre claridad.' },
    { label: 'Ataque 3–5kHz', fromHz: 2800, toHz: 5200, action: 'boost', note: 'Definición del mazo para cortar la mezcla.' },
  ],
  snare: [
    { label: 'HPF <100Hz', fromHz: 20, toHz: 100, action: 'hpf', note: 'Elimina sangrado grave del bombo.' },
    { label: 'Cuerpo 180–240Hz', fromHz: 170, toHz: 250, action: 'boost', note: 'Fundamental sólida de la caja.' },
    { label: 'Anillo 500–800Hz', fromHz: 480, toHz: 850, action: 'cut', note: 'Controla resonancia metálica molesta.' },
    { label: 'Bordonera 5–8kHz', fromHz: 4800, toHz: 8500, action: 'air', note: 'Brillo de la bordonera y presencia.' },
  ],
  bass: [
    { label: 'HPF <40Hz', fromHz: 20, toHz: 40, action: 'hpf', note: 'Controla excursión innecesaria de subwoofers.' },
    { label: 'Espacio Bombo 60Hz', fromHz: 50, toHz: 75, action: 'cut', note: 'Haz espacio al punch del bombo si compiten.' },
    { label: 'Cuerpo 90–140Hz', fromHz: 85, toHz: 145, action: 'boost', note: 'Calidez y peso musical del bajo.' },
    { label: 'Dedos / Ataque 800Hz–1.5kHz', fromHz: 750, toHz: 1600, action: 'boost', note: 'Articulación para escucharse en sistemas pequeños.' },
  ],
  keys: [
    { label: 'HPF <110Hz', fromHz: 20, toHz: 110, action: 'hpf', note: 'Evita chocar con bajo y bombo.' },
    { label: 'Espacio Voz 1–3kHz', fromHz: 1000, toHz: 3000, action: 'cut', note: 'Carving suave para dejar respirar la voz principal.' },
    { label: 'Brillo 6–10kHz', fromHz: 6000, toHz: 10000, action: 'air', note: 'Detalle armónico sin dureza.' },
  ],
  vocal: [
    { label: 'HPF <100Hz', fromHz: 20, toHz: 100, action: 'hpf', note: 'Elimina golpes de pie de micrófono y plosivas.' },
    { label: 'Barro 250–400Hz', fromHz: 230, toHz: 420, action: 'cut', note: 'Reduce efecto de proximidad y sonido nasal.' },
    { label: 'Presencia 3–5kHz', fromHz: 2800, toHz: 5200, action: 'boost', note: 'Inteligibilidad y claridad al frente de la mezcla.' },
    { label: 'Aire >10kHz', fromHz: 10000, toHz: 16000, action: 'air', note: 'Brillo sedoso en voces de estudio/en vivo.' },
  ],
  choir: [
    { label: 'HPF <140Hz', fromHz: 20, toHz: 140, action: 'hpf', note: 'Mantiene los coros limpios por encima de la base.' },
    { label: 'Ceder a Lead 2.5–4kHz', fromHz: 2400, toHz: 4200, action: 'cut', note: 'Deja el protagonismo a la voz líder.' },
    { label: 'Aire Estéreo >8kHz', fromHz: 8000, toHz: 15000, action: 'air', note: 'Sensación de amplitud y textura armónica.' },
  ],
};

export interface ReferenceChannelPatch {
  hpfEnabled: boolean;
  hpfFreq: number;
  eqEnabled: boolean;
  eqBands: EqBand[];
  compEnabled: boolean;
  compThreshold: number;
  compRatio: number;
  compAttackMs: number;
  compReleaseMs: number;
  compMakeupDb: number;
}

export const REFERENCE_PRO_PATCHES: Record<ChannelId, ReferenceChannelPatch> = {
  kick: {
    hpfEnabled: true,
    hpfFreq: 35,
    eqEnabled: true,
    eqBands: [
      { id: 'b1', label: 'Low', type: 'lowshelf', freq: 65, gain: 3.5, q: 0.9 },
      { id: 'b2', label: 'Low-Mid', type: 'peaking', freq: 310, gain: -5.0, q: 1.8 },
      { id: 'b3', label: 'High-Mid', type: 'peaking', freq: 3800, gain: 4.0, q: 1.5 },
      { id: 'b4', label: 'High', type: 'highshelf', freq: 9000, gain: -2.0, q: 0.8 },
    ],
    compEnabled: true,
    compThreshold: -16,
    compRatio: 4,
    compAttackMs: 18,
    compReleaseMs: 110,
    compMakeupDb: 2.5,
  },
  snare: {
    hpfEnabled: true,
    hpfFreq: 105,
    eqEnabled: true,
    eqBands: [
      { id: 'b1', label: 'Low', type: 'lowshelf', freq: 195, gain: 2.5, q: 1.0 },
      { id: 'b2', label: 'Low-Mid', type: 'peaking', freq: 620, gain: -3.5, q: 2.2 },
      { id: 'b3', label: 'High-Mid', type: 'peaking', freq: 3200, gain: 2.5, q: 1.4 },
      { id: 'b4', label: 'High', type: 'highshelf', freq: 7500, gain: 3.0, q: 0.8 },
    ],
    compEnabled: true,
    compThreshold: -18,
    compRatio: 4.5,
    compAttackMs: 12,
    compReleaseMs: 95,
    compMakeupDb: 3.0,
  },
  bass: {
    hpfEnabled: true,
    hpfFreq: 42,
    eqEnabled: true,
    eqBands: [
      { id: 'b1', label: 'Low', type: 'lowshelf', freq: 110, gain: 2.5, q: 0.9 },
      { id: 'b2', label: 'Low-Mid', type: 'peaking', freq: 240, gain: -2.5, q: 1.4 },
      { id: 'b3', label: 'High-Mid', type: 'peaking', freq: 1100, gain: 3.0, q: 1.3 },
      { id: 'b4', label: 'High', type: 'highshelf', freq: 5000, gain: -2.5, q: 0.8 },
    ],
    compEnabled: true,
    compThreshold: -20,
    compRatio: 5,
    compAttackMs: 14,
    compReleaseMs: 160,
    compMakeupDb: 3.5,
  },
  keys: {
    hpfEnabled: true,
    hpfFreq: 120,
    eqEnabled: true,
    eqBands: [
      { id: 'b1', label: 'Low', type: 'lowshelf', freq: 180, gain: -2.0, q: 0.8 },
      { id: 'b2', label: 'Low-Mid', type: 'peaking', freq: 450, gain: -2.0, q: 1.2 },
      { id: 'b3', label: 'High-Mid', type: 'peaking', freq: 2400, gain: -3.0, q: 1.5 },
      { id: 'b4', label: 'High', type: 'highshelf', freq: 8500, gain: 2.0, q: 0.8 },
    ],
    compEnabled: true,
    compThreshold: -22,
    compRatio: 2.5,
    compAttackMs: 25,
    compReleaseMs: 220,
    compMakeupDb: 1.5,
  },
  vocal: {
    hpfEnabled: true,
    hpfFreq: 105,
    eqEnabled: true,
    eqBands: [
      { id: 'b1', label: 'Low', type: 'lowshelf', freq: 160, gain: -1.5, q: 0.8 },
      { id: 'b2', label: 'Low-Mid', type: 'peaking', freq: 310, gain: -3.5, q: 1.6 },
      { id: 'b3', label: 'High-Mid', type: 'peaking', freq: 3600, gain: 3.5, q: 1.4 },
      { id: 'b4', label: 'High', type: 'highshelf', freq: 11000, gain: 2.5, q: 0.8 },
    ],
    compEnabled: true,
    compThreshold: -20,
    compRatio: 4,
    compAttackMs: 10,
    compReleaseMs: 130,
    compMakeupDb: 3.0,
  },
  choir: {
    hpfEnabled: true,
    hpfFreq: 150,
    eqEnabled: true,
    eqBands: [
      { id: 'b1', label: 'Low', type: 'lowshelf', freq: 200, gain: -2.5, q: 0.8 },
      { id: 'b2', label: 'Low-Mid', type: 'peaking', freq: 500, gain: -2.0, q: 1.3 },
      { id: 'b3', label: 'High-Mid', type: 'peaking', freq: 3200, gain: -2.5, q: 1.4 },
      { id: 'b4', label: 'High', type: 'highshelf', freq: 10000, gain: 3.0, q: 0.8 },
    ],
    compEnabled: true,
    compThreshold: -24,
    compRatio: 3,
    compAttackMs: 20,
    compReleaseMs: 240,
    compMakeupDb: 2.0,
  },
};

function makeChannel(partial: Partial<ChannelState> & Pick<ChannelState, 'id' | 'name' | 'shortName' | 'color' | 'subgroup' | 'dca'>): ChannelState {
  return {
    preampGainDb: 0,
    phantom48v: partial.id === 'vocal' || partial.id === 'choir',
    phaseInvert: false,
    hpfEnabled: false,
    hpfFreq: 80,
    gateEnabled: false,
    gateThreshold: -38,
    gateRange: -24,
    eqEnabled: true,
    eqBands: [
      { id: 'b1', label: 'Low', type: 'lowshelf', freq: 100, gain: 0, q: 0.8 },
      { id: 'b2', label: 'Low-Mid', type: 'peaking', freq: 350, gain: 0, q: 1.4 },
      { id: 'b3', label: 'High-Mid', type: 'peaking', freq: 3000, gain: 0, q: 1.4 },
      { id: 'b4', label: 'High', type: 'highshelf', freq: 9500, gain: 0, q: 0.8 },
    ],
    compEnabled: false,
    compThreshold: -18,
    compRatio: 3.5,
    compAttackMs: 12,
    compReleaseMs: 140,
    compMakeupDb: 0,
    faderDb: -2,
    pan: 0,
    mute: false,
    solo: false,
    sends: {
      iem1: 0.45,
      iem2: 0.45,
      wedge: 0.35,
      fxReverb: 0.12,
      fxDelay: 0.0,
    },
    sendModes: {
      iem1: 'pre',
      iem2: 'pre',
      wedge: 'pre',
      fxReverb: 'post',
      fxDelay: 'post',
    },
    customAudioName: null,
    ...partial,
  };
}

const MISSION_STORAGE_KEY = 'aetheris_audio_lab_missions_v1';

export function loadMissionProgress(): MissionProgressRecord {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(MISSION_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as MissionProgressRecord;
      if (Array.isArray(parsed.completedIds) && typeof parsed.scores === 'object') {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read failure
  }
  return { completedIds: [], scores: {}, lastUpdated: null };
}

export function saveMissionProgress(record: MissionProgressRecord): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MISSION_STORAGE_KEY, JSON.stringify(record));
    }
  } catch {
    // Ignore storage write failure
  }
}

export function createInitialAudioLabState(): AudioLabState {
  const defaultVenue = VENUE_PRESETS.theater;
  const defaultElements = createDefaultStageElements(defaultVenue);

  return {
    activeTab: 'stage',
    isPlaying: false,
    panicMuted: false,
    bpm: 116,
    sourceMode: 'band',
    sineFreqHz: 1000,
    monitorBus: 'foh',
    selectedChannelId: 'vocal',
    selectedBlock: 'eq',
    guideMode: false,
    abCompareRef: false,
    masterFaderDb: 0,
    masterLimiterThresholdDb: -2,
    fxReverbReturnDb: -6,
    fxDelayReturnDb: -9,
    channels: {
      kick: makeChannel({
        id: 'kick',
        name: 'Bombo (Kick)',
        shortName: 'KICK',
        color: '#FF5722',
        subgroup: 'drums',
        dca: 'dca1',
        faderDb: -1,
        sends: { iem1: 0.3, iem2: 0.85, wedge: 0.25, fxReverb: 0.0, fxDelay: 0.0 },
      }),
      snare: makeChannel({
        id: 'snare',
        name: 'Caja / Batería',
        shortName: 'SNARE',
        color: '#F97316',
        subgroup: 'drums',
        dca: 'dca1',
        faderDb: -2.5,
        sends: { iem1: 0.35, iem2: 0.8, wedge: 0.3, fxReverb: 0.28, fxDelay: 0.0 },
      }),
      bass: makeChannel({
        id: 'bass',
        name: 'Bajo Eléctrico',
        shortName: 'BASS',
        color: '#06B6D4',
        subgroup: 'instruments',
        dca: 'dca1',
        faderDb: -2,
        sends: { iem1: 0.45, iem2: 0.72, wedge: 0.3, fxReverb: 0.0, fxDelay: 0.0 },
      }),
      keys: makeChannel({
        id: 'keys',
        name: 'Guitarra / Teclas',
        shortName: 'KEYS',
        color: '#3B82F6',
        subgroup: 'instruments',
        dca: 'dca2',
        faderDb: -4,
        pan: -0.22,
        sends: { iem1: 0.55, iem2: 0.4, wedge: 0.35, fxReverb: 0.24, fxDelay: 0.18 },
      }),
      vocal: makeChannel({
        id: 'vocal',
        name: 'Voz Principal',
        shortName: 'VOCAL',
        color: '#10B981',
        subgroup: 'vocals',
        dca: 'dca3',
        faderDb: 0,
        hpfEnabled: true,
        hpfFreq: 95,
        sends: { iem1: 0.92, iem2: 0.5, wedge: 0.88, fxReverb: 0.34, fxDelay: 0.26 },
      }),
      choir: makeChannel({
        id: 'choir',
        name: 'Coros / Ambiente',
        shortName: 'COROS',
        color: '#A855F7',
        subgroup: 'vocals',
        dca: 'dca3',
        faderDb: -5,
        pan: 0.24,
        sends: { iem1: 0.4, iem2: 0.25, wedge: 0.2, fxReverb: 0.45, fxDelay: 0.15 },
      }),
    },
    busEqs: {
      foh: {
        id: 'foh',
        label: 'FOH Público',
        enabled: true,
        lowGain: 0,
        midFreq: 400,
        midGain: 0,
        midQ: 1.4,
        highGain: 0,
        levelDb: 0,
      },
      iem1: {
        id: 'iem1',
        label: 'IEM 1 Cantante',
        enabled: true,
        lowGain: 1.5,
        midFreq: 3200,
        midGain: -1.5,
        midQ: 1.6,
        highGain: -1.0,
        levelDb: 0,
      },
      iem2: {
        id: 'iem2',
        label: 'IEM 2 Baterista',
        enabled: true,
        lowGain: 2.0,
        midFreq: 2500,
        midGain: -1.0,
        midQ: 1.5,
        highGain: -1.5,
        levelDb: 0,
      },
      wedge: {
        id: 'wedge',
        label: 'Monitor de Piso',
        enabled: true,
        lowGain: -3.0,
        midFreq: 2500,
        midGain: 0,
        midQ: 5.0,
        highGain: -2.0,
        levelDb: 0,
      },
    },
    subgroups: {
      drums: {
        id: 'drums',
        name: 'Subgrupo Batería',
        faderDb: 0,
        mute: false,
        compEnabled: true,
        compThreshold: -14,
        compRatio: 3,
      },
      instruments: {
        id: 'instruments',
        name: 'Subgrupo Instrumentos',
        faderDb: 0,
        mute: false,
        compEnabled: false,
        compThreshold: -16,
        compRatio: 2.5,
      },
      vocals: {
        id: 'vocals',
        name: 'Subgrupo Voces',
        faderDb: 0,
        mute: false,
        compEnabled: true,
        compThreshold: -16,
        compRatio: 3,
      },
    },
    dcas: {
      dca1: { id: 'dca1', name: 'DCA 1 · Ritmo', faderDb: 0, mute: false },
      dca2: { id: 'dca2', name: 'DCA 2 · Armonía', faderDb: 0, mute: false },
      dca3: { id: 'dca3', name: 'DCA 3 · Voces', faderDb: 0, mute: false },
    },
    matrices: {
      foh: {
        id: 'foh',
        name: 'Matriz FOH L/R',
        levelDb: 0,
        mute: false,
        delayMs: 0,
        limiterEnabled: true,
        limiterThresholdDb: -1.5,
      },
      subs: {
        id: 'subs',
        name: 'Matriz Subwoofers',
        levelDb: 0,
        mute: false,
        delayMs: 0,
        limiterEnabled: true,
        limiterThresholdDb: -2.0,
      },
      delays: {
        id: 'delays',
        name: 'Matriz Torres Delay',
        levelDb: 0,
        mute: false,
        delayMs: 0, // intentionally unaligned initially so student discovers alignment!
        limiterEnabled: true,
        limiterThresholdDb: -2.0,
      },
      stream: {
        id: 'stream',
        name: 'Matriz Livestream',
        levelDb: -2,
        mute: false,
        delayMs: 0,
        limiterEnabled: true,
        limiterThresholdDb: -1.0,
      },
    },
    stage: {
      venueId: 'theater',
      subConfig: 'lr',
      showWavefronts: true,
      showHeatmap: true,
      inspectFreqHz: 63,
      delayTowerMs: 0,
      haasOffsetMs: 10,
      elements: defaultElements,
    },
    missionProgress: loadMissionProgress(),
  };
}
