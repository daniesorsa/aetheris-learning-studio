import type {
  EqBand,
  StageElement,
  SubConfig,
  Vec2,
  VenueId,
  VenuePreset,
} from '../types/audio';

export const SPEED_OF_SOUND_MS = 343; // m/s at 20°C

export const VENUE_PRESETS: Record<VenueId, VenuePreset> = {
  church: {
    id: 'church',
    name: 'Iglesia / Templo Moderno',
    subtitle: 'Paredes reflectantes · RT60 alto (2.1 s)',
    widthM: 22,
    lengthM: 32,
    stageDepthM: 6,
    rt60Sec: 2.1,
    wallReflection: 0.72,
    advice: [
      'Mantén el nivel en escenario (SPL) lo más bajo posible usando IEM en vez de cuñas ruidosas.',
      'Configura los subwoofers en Cardioide/End-Fire para evitar acumulación de graves en el altar.',
      'Alinea las torres de delay con +8 a +12 ms de Efecto Haas para preservar inteligibilidad vocal.',
    ],
  },
  club: {
    id: 'club',
    name: 'Club / Bar Pequeño',
    subtitle: 'Techo bajo · Graves cargados y bleed (0.85 s)',
    widthM: 12,
    lengthM: 16,
    stageDepthM: 4,
    rt60Sec: 0.85,
    wallReflection: 0.52,
    advice: [
      'El bleed acústico de batería y amplificadores domina la sala: mezcla alrededor de ellos.',
      'Usa HPF agresivo en voces y guitarras para limpiar la bola de graves entre 100–250 Hz.',
      'Controla los monitores de piso para evitar acoples tempranos por rebote de techo bajo.',
    ],
  },
  theater: {
    id: 'theater',
    name: 'Teatro Acústicamente Tratado',
    subtitle: 'Respuesta balanceada y seca (1.1 s)',
    widthM: 20,
    lengthM: 28,
    stageDepthM: 6,
    rt60Sec: 1.1,
    wallReflection: 0.25,
    advice: [
      'Ideal para apreciar cambios finos de EQ, compresión paralela y espacialidad estéreo.',
      'Los Front Fills son clave para las primeras 3 filas donde los Mains L/R abren por encima.',
      'Aplica delays precisos en torres bajo balcón para evitar filtrado peine.',
    ],
  },
  outdoor: {
    id: 'outdoor',
    name: 'Aire Libre / Festival',
    subtitle: 'Sin paredes · Pérdida por distancia (0.25 s)',
    widthM: 34,
    lengthM: 44,
    stageDepthM: 8,
    rt60Sec: 0.25,
    wallReflection: 0.04,
    advice: [
      'Al no haber paredes reflectantes, pierdes -6 dB cada vez que duplicas la distancia.',
      'Las torres de delay son obligatorias más allá de 20 m para no castigar las primeras filas.',
      'El arreglo Cardioide o Centro Mono evita el "power alley" y fugas hacia zonas vecinas.',
    ],
  },
  gym: {
    id: 'gym',
    name: 'Gimnasio / Salón Multiusos',
    subtitle: 'Rebotes largos y baja inteligibilidad (2.9 s)',
    widthM: 24,
    lengthM: 34,
    stageDepthM: 5,
    rt60Sec: 2.9,
    wallReflection: 0.84,
    advice: [
      'Evita excitar las paredes traseras: reduce el volumen general y usa torres de delay cercanas.',
      'Recorta 250–500 Hz en la mezcla FOH para reducir el lodo reverberante.',
      'Prefiere voces más secas (menos FX Reverb) porque la sala ya añade cola excesiva.',
    ],
  },
};

export function createDefaultStageElements(venue: VenuePreset): StageElement[] {
  const cx = venue.widthM / 2;
  const stageFront = venue.stageDepthM;
  const paOffset = Math.min(venue.widthM * 0.32, 7.5);
  const subOffset = Math.min(venue.widthM * 0.22, 4.8);
  const delayY = Math.min(stageFront + (venue.lengthM - stageFront) * 0.52, venue.lengthM - 5);

  return [
    {
      id: 'main_l',
      kind: 'main_l',
      label: 'Main L (PA Izq)',
      shortLabel: 'MAIN L',
      x: round2(cx - paOffset),
      y: round2(stageFront),
      enabled: true,
    },
    {
      id: 'main_r',
      kind: 'main_r',
      label: 'Main R (PA Der)',
      shortLabel: 'MAIN R',
      x: round2(cx + paOffset),
      y: round2(stageFront),
      enabled: true,
    },
    {
      id: 'sub_l',
      kind: 'sub_l',
      label: 'Subwoofer L',
      shortLabel: 'SUB L',
      x: round2(cx - subOffset),
      y: round2(stageFront + 0.6),
      enabled: true,
    },
    {
      id: 'sub_r',
      kind: 'sub_r',
      label: 'Subwoofer R',
      shortLabel: 'SUB R',
      x: round2(cx + subOffset),
      y: round2(stageFront + 0.6),
      enabled: true,
    },
    {
      id: 'front_fill',
      kind: 'front_fill',
      label: 'Front Fill Centro',
      shortLabel: 'FF',
      x: round2(cx),
      y: round2(stageFront + 0.3),
      enabled: true,
    },
    {
      id: 'delay_l',
      kind: 'delay_l',
      label: 'Torre Delay L',
      shortLabel: 'DLY L',
      x: round2(cx - paOffset * 0.92),
      y: round2(delayY),
      enabled: true,
    },
    {
      id: 'delay_r',
      kind: 'delay_r',
      label: 'Torre Delay R',
      shortLabel: 'DLY R',
      x: round2(cx + paOffset * 0.92),
      y: round2(delayY),
      enabled: true,
    },
    {
      id: 'wedge',
      kind: 'wedge',
      label: 'Monitor de Piso (Wedge)',
      shortLabel: 'WEDGE',
      x: round2(cx),
      y: round2(Math.max(1.5, stageFront - 1.6)),
      enabled: true,
    },
    {
      id: 'listener',
      kind: 'listener',
      label: 'Oyente / Posición FOH',
      shortLabel: 'FOH',
      x: round2(cx + 0.5),
      y: round2(Math.min(venue.lengthM - 3.5, delayY + 4.5)),
      enabled: true,
    },
  ];
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function dbToLinear(db: number): number {
  if (db <= -60) return 0;
  return Math.pow(10, db / 20);
}

export function linearToDb(lin: number): number {
  if (lin <= 0.00001) return -100;
  return 20 * Math.log10(lin);
}

export function distance2D(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Exact acoustic propagation time in milliseconds: Δt = (Δd / 343) * 1000
 */
export function calculateDelayAlignmentMs(mainPos: Vec2, towerPos: Vec2): number {
  const dist = distance2D(mainPos, towerPos);
  return round2((dist / SPEED_OF_SOUND_MS) * 1000);
}

/**
 * Adds Haas precedence offset (typically 5–15 ms) so the human ear localizes the
 * acoustic image to the stage Mains while enjoying clarity from the Delay Tower.
 */
export function calculateHaasTargetMs(baseAlignmentMs: number, haasExtraMs = 10): number {
  return round2(Math.max(0, baseAlignmentMs + haasExtraMs));
}

/**
 * Inverse-square law gain relative to a reference distance (default 2m).
 * Doubling distance drops pressure level by 6.02 dB (linear amplitude halves).
 */
export function inverseSquareGain(distanceM: number, refDistM = 2): number {
  const safeDist = Math.max(distanceM, 0.75);
  return clamp(refDistM / safeDist, 0.04, 1.4);
}

export function getEffectiveSubPositions(
  elements: StageElement[],
  subConfig: SubConfig,
  venue: VenuePreset
): Array<{ x: number; y: number; polarity: 1 | -1; delaySec: number; gain: number }> {
  const subL = elements.find((e) => e.kind === 'sub_l' && e.enabled);
  const subR = elements.find((e) => e.kind === 'sub_r' && e.enabled);
  if (!subL && !subR) return [];

  const cx = venue.widthM / 2;
  const frontY = venue.stageDepthM + 0.6;

  if (subConfig === 'mono_center') {
    const avgY = subL && subR ? (subL.y + subR.y) / 2 : frontY;
    return [
      { x: cx - 0.35, y: avgY, polarity: 1, delaySec: 0, gain: 0.75 },
      { x: cx + 0.35, y: avgY, polarity: 1, delaySec: 0, gain: 0.75 },
    ];
  }

  if (subConfig === 'cardioid_endfire') {
    // Classic 1.35m spaced gradient cardioid pair: rear driver inverted & delayed by spacing/c
    // Cancels energy toward stage (y < frontY) and sums constructively forward (+y)
    const spacingM = 1.35;
    const avgY = subL && subR ? (subL.y + subR.y) / 2 : frontY;
    const delaySec = spacingM / SPEED_OF_SOUND_MS;
    return [
      { x: cx, y: avgY + spacingM * 0.5, polarity: 1, delaySec: 0, gain: 0.9 },
      { x: cx, y: avgY - spacingM * 0.5, polarity: -1, delaySec, gain: 0.88 },
    ];
  }

  // Default L/R split subs (creates classic power alley & side nulls at 63-100 Hz)
  const list: Array<{ x: number; y: number; polarity: 1 | -1; delaySec: number; gain: number }> = [];
  if (subL) list.push({ x: subL.x, y: subL.y, polarity: 1, delaySec: 0, gain: 0.78 });
  if (subR) list.push({ x: subR.x, y: subR.y, polarity: 1, delaySec: 0, gain: 0.78 });
  return list;
}

export interface WaveFieldSample {
  splDb: number; // roughly -24 to +6 dB relative
  normalized: number; // 0 to 1 for color mapping
  interferenceDepth: number; // 0 = clean, 1 = deep cancellation null
}

/**
 * Evaluates steady-state complex acoustic pressure field at point (x, y)
 * for a given inspection frequency (e.g., 63 Hz for Subs, 1000 Hz for Mains/Delays).
 */
export function computeWaveFieldSample(
  x: number,
  y: number,
  elements: StageElement[],
  venue: VenuePreset,
  subConfig: SubConfig,
  inspectFreqHz: number,
  delayTowerMs: number
): WaveFieldSample {
  const k = (2 * Math.PI * inspectFreqHz) / SPEED_OF_SOUND_MS;
  const omega = 2 * Math.PI * inspectFreqHz;
  const isSubBand = inspectFreqHz <= 140;

  let sumRe = 0;
  let sumIm = 0;
  let incoherentSum = 0;

  const addSource = (
    sx: number,
    sy: number,
    gain: number,
    polarity: 1 | -1,
    delaySec: number,
    forwardDirectional: boolean
  ) => {
    const dx = x - sx;
    const dy = y - sy;
    const dist = Math.max(Math.hypot(dx, dy), 0.6);

    // Speakers project predominantly forward (+y) at mid/high frequencies
    let dirFactor = 1.0;
    if (forwardDirectional) {
      const cosTheta = dy / dist;
      dirFactor = 0.25 + 0.75 * Math.max(0, (cosTheta + 0.35) / 1.35);
    }

    const amp = (gain * dirFactor * 2.2) / Math.pow(dist, 0.85);
    const phase = -k * dist - omega * delaySec + (polarity < 0 ? Math.PI : 0);
    sumRe += amp * Math.cos(phase);
    sumIm += amp * Math.sin(phase);
    incoherentSum += amp;

    // First-order side-wall mirror reflections when inside a reflective venue
    if (venue.wallReflection > 0.12 && !isSubBand) {
      const reflGain = venue.wallReflection * 0.32 * amp;
      const dLeft = Math.max(Math.hypot(x + sx, dy), 1.0);
      const dRight = Math.max(Math.hypot(2 * venue.widthM - sx - x, dy), 1.0);
      sumRe += reflGain * Math.cos(-k * dLeft - omega * delaySec);
      sumIm += reflGain * Math.sin(-k * dLeft - omega * delaySec);
      sumRe += reflGain * Math.cos(-k * dRight - omega * delaySec);
      sumIm += reflGain * Math.sin(-k * dRight - omega * delaySec);
    }
  };

  if (isSubBand) {
    const subs = getEffectiveSubPositions(elements, subConfig, venue);
    for (const s of subs) {
      addSource(s.x, s.y, s.gain, s.polarity, s.delaySec, false);
    }
  } else {
    const delaySec = delayTowerMs / 1000;
    for (const el of elements) {
      if (!el.enabled) continue;
      if (el.kind === 'main_l' || el.kind === 'main_r') {
        addSource(el.x, el.y, 1.0, 1, 0, true);
      } else if (el.kind === 'front_fill') {
        addSource(el.x, el.y, 0.45, 1, 0, true);
      } else if (el.kind === 'delay_l' || el.kind === 'delay_r') {
        addSource(el.x, el.y, 0.72, 1, delaySec, true);
      }
    }
  }

  const coherentMag = Math.hypot(sumRe, sumIm);
  const splDb = clamp(linearToDb(coherentMag + 0.001), -28, 10);
  const normalized = clamp((splDb + 24) / 30, 0, 1);
  const interferenceDepth =
    incoherentSum > 0.01 ? clamp(1 - coherentMag / incoherentSum, 0, 1) : 0;

  return { splDb: round2(splDb), normalized, interferenceDepth: round2(interferenceDepth) };
}

export interface ListenerAcousticResponse {
  distanceToMainLM: number;
  distanceToMainRM: number;
  distanceToNearestTowerM: number;
  mainToTowerDistanceM: number;
  recommendedDelayMs: number;
  recommendedHaasMs: number;
  configuredDelayMs: number;
  arrivalDeltaMs: number; // Tower arrival minus Main arrival at listener
  delayStatus: 'aligned' | 'haas' | 'echo_early' | 'echo_late' | 'ahead_of_towers';
  directGain: number;
  stereoPan: number; // -1 to +1
  combDelaySec: number;
  combMix: number; // 0 to 0.65
  towerAudibleGain: number;
  towerAudioDelaySec: number;
  reverbWet: number; // 0 to 0.75
  estimatedSplDb: number;
  subStageBleedDb: number;
  statusMessage: string;
}

/**
 * Computes exact acoustic parameters heard by the draggable Listener / FOH position
 * to drive real-time Web Audio spatialization and telemetry HUD.
 */
export function computeListenerAcousticResponse(
  elements: StageElement[],
  venue: VenuePreset,
  subConfig: SubConfig,
  delayTowerMs: number,
  haasOffsetMs = 10
): ListenerAcousticResponse {
  const listener = elements.find((e) => e.kind === 'listener') ?? {
    x: venue.widthM / 2,
    y: venue.lengthM * 0.6,
  };
  const mainL = elements.find((e) => e.kind === 'main_l' && e.enabled);
  const mainR = elements.find((e) => e.kind === 'main_r' && e.enabled);
  const delayL = elements.find((e) => e.kind === 'delay_l' && e.enabled);
  const delayR = elements.find((e) => e.kind === 'delay_r' && e.enabled);

  const fallbackL = { x: venue.widthM * 0.25, y: venue.stageDepthM };
  const fallbackR = { x: venue.widthM * 0.75, y: venue.stageDepthM };

  const posMainL = mainL ?? fallbackL;
  const posMainR = mainR ?? fallbackR;

  const dL = distance2D(listener, posMainL);
  const dR = distance2D(listener, posMainR);
  const avgMainDist = (dL + dR) / 2;

  // Stereo pan shifts toward closer Main speaker
  const stereoPan = clamp((dL - dR) / Math.max(venue.widthM * 0.35, 3), -0.85, 0.85);

  // Inverse square attenuation from Mains
  const directGain = inverseSquareGain(avgMainDist, 3.2);
  const estimatedSplDb = round2(104 + linearToDb(directGain));

  // Comb filtering between Main L and Main R arrival difference
  const lrPathDeltaM = Math.abs(dL - dR);
  const combDelaySec = clamp(lrPathDeltaM / SPEED_OF_SOUND_MS, 0.0005, 0.035);
  // Comb filtering strongest when equidistant-ish with small 0.3m–5m path difference
  const combMix =
    mainL && mainR && lrPathDeltaM > 0.15 && lrPathDeltaM < 6.0
      ? clamp(0.45 * (1 - Math.abs(stereoPan) * 0.75), 0.05, 0.45)
      : 0.04;

  // Delay tower geometry and arrival calculation
  const activeTowers = [delayL, delayR].filter(Boolean) as StageElement[];
  let mainToTowerDistanceM = 12;
  let nearestTowerDist = 99;
  let listenerBehindTowers = false;

  if (activeTowers.length > 0) {
    const refMain = mainL ?? mainR ?? posMainL;
    const refTower = delayL ?? delayR ?? activeTowers[0];
    mainToTowerDistanceM = round2(distance2D(refMain, refTower));

    const towerDists = activeTowers.map((t) => distance2D(listener, t));
    nearestTowerDist = Math.min(...towerDists);
    const avgTowerY = activeTowers.reduce((acc, t) => acc + t.y, 0) / activeTowers.length;
    listenerBehindTowers = listener.y >= avgTowerY - 0.5;
  }

  const recommendedDelayMs = round2((mainToTowerDistanceM / SPEED_OF_SOUND_MS) * 1000);
  const recommendedHaasMs = calculateHaasTargetMs(recommendedDelayMs, haasOffsetMs);

  const mainArrivalMs = (avgMainDist / SPEED_OF_SOUND_MS) * 1000;
  const towerArrivalMs = (nearestTowerDist / SPEED_OF_SOUND_MS) * 1000 + delayTowerMs;
  const arrivalDeltaMs = round2(towerArrivalMs - mainArrivalMs);

  let delayStatus: ListenerAcousticResponse['delayStatus'] = 'ahead_of_towers';
  let statusMessage = 'Oyente delante de las torres de delay: domina el PA Principal.';

  if (activeTowers.length > 0 && listenerBehindTowers) {
    if (arrivalDeltaMs >= -3 && arrivalDeltaMs <= 4) {
      delayStatus = 'aligned';
      statusMessage = `Alineado en fase (${arrivalDeltaMs >= 0 ? '+' : ''}${arrivalDeltaMs} ms): suma limpia.`;
    } else if (arrivalDeltaMs > 4 && arrivalDeltaMs <= 18) {
      delayStatus = 'haas';
      statusMessage = `Efecto Haas óptimo (+${arrivalDeltaMs} ms): claridad alta e imagen en el escenario.`;
    } else if (arrivalDeltaMs < -3) {
      delayStatus = 'echo_early';
      statusMessage = `Torre llega antes que el Main (${arrivalDeltaMs} ms): falta delay en la torre.`;
    } else {
      delayStatus = 'echo_late';
      statusMessage = `Torre con exceso de retardo (+${arrivalDeltaMs} ms): eco audible en la sala.`;
    }
  }

  // Audible tower feed for Web Audio engine (strongest behind towers)
  const towerAudibleGain =
    activeTowers.length > 0 && listenerBehindTowers
      ? clamp(inverseSquareGain(nearestTowerDist, 2.6) * 0.72, 0.08, 0.85)
      : 0.0;

  // Absolute time offset between main and tower heard in Web Audio
  const towerAudioDelaySec = clamp(Math.abs(arrivalDeltaMs) / 1000, 0.001, 0.28);

  // Critical distance / reverb wet ratio grows with distance & venue RT60
  const distFactor = clamp(avgMainDist / Math.max(venue.lengthM * 0.75, 8), 0.12, 1.0);
  const reverbWet = round2(
    clamp(venue.wallReflection * 0.42 + (venue.rt60Sec / 3.2) * distFactor * 0.45, 0.03, 0.74)
  );

  // Sub bleed onto stage (back wall cancellation estimate for cardioid vs L/R)
  const subStageBleedDb =
    subConfig === 'cardioid_endfire' ? -13.5 : subConfig === 'mono_center' ? -2.0 : 0.0;

  return {
    distanceToMainLM: round2(dL),
    distanceToMainRM: round2(dR),
    distanceToNearestTowerM: round2(nearestTowerDist),
    mainToTowerDistanceM,
    recommendedDelayMs,
    recommendedHaasMs,
    configuredDelayMs: round2(delayTowerMs),
    arrivalDeltaMs,
    delayStatus,
    directGain: round2(directGain),
    stereoPan: round2(stereoPan),
    combDelaySec: round2(combDelaySec * 1000) / 1000,
    combMix: round2(combMix),
    towerAudibleGain: round2(towerAudibleGain),
    towerAudioDelaySec: round2(towerAudioDelaySec * 1000) / 1000,
    reverbWet,
    estimatedSplDb,
    subStageBleedDb,
    statusMessage,
  };
}

/**
 * Computes exact digital biquad filter magnitude (in dB) at frequency f
 * matching Web Audio API's BiquadFilterNode (Audio EQ Cookbook).
 */
export function computeBiquadMagnitudeDb(
  type: 'highpass' | 'lowshelf' | 'peaking' | 'highshelf',
  f: number,
  f0: number,
  gainDb: number,
  q: number,
  sampleRate = 48000
): number {
  const safeF0 = clamp(f0, 15, sampleRate * 0.45);
  const safeQ = Math.max(q, 0.1);
  const w0 = (2 * Math.PI * safeF0) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * safeQ);
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (type === 'highpass') {
    b0 = (1 + cosW0) / 2;
    b1 = -(1 + cosW0);
    b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (type === 'peaking') {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / A;
  } else if (type === 'lowshelf') {
    const beta = Math.sqrt(A) / safeQ;
    b0 = A * (A + 1 - (A - 1) * cosW0 + beta * sinW0);
    b1 = 2 * A * (A - 1 - (A + 1) * cosW0);
    b2 = A * (A + 1 - (A - 1) * cosW0 - beta * sinW0);
    a0 = A + 1 + (A - 1) * cosW0 + beta * sinW0;
    a1 = -2 * (A - 1 + (A + 1) * cosW0);
    a2 = A + 1 + (A - 1) * cosW0 - beta * sinW0;
  } else if (type === 'highshelf') {
    const beta = Math.sqrt(A) / safeQ;
    b0 = A * (A + 1 + (A - 1) * cosW0 + beta * sinW0);
    b1 = -2 * A * (A - 1 + (A + 1) * cosW0);
    b2 = A * (A + 1 + (A - 1) * cosW0 - beta * sinW0);
    a0 = A + 1 - (A - 1) * cosW0 + beta * sinW0;
    a1 = 2 * (A - 1 - (A + 1) * cosW0);
    a2 = A + 1 - (A - 1) * cosW0 - beta * sinW0;
  }

  // Evaluate |H(e^{jw})| at target frequency f
  const w = (2 * Math.PI * f) / sampleRate;
  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cos2W = Math.cos(2 * w);
  const sin2W = Math.sin(2 * w);

  const numRe = (b0 + b1 * cosW + b2 * cos2W) / a0;
  const numIm = (-b1 * sinW - b2 * sin2W) / a0;
  const denRe = (a0 + a1 * cosW + a2 * cos2W) / a0;
  const denIm = (-a1 * sinW - a2 * sin2W) / a0;

  const mag = Math.hypot(numRe, numIm) / Math.max(Math.hypot(denRe, denIm), 1e-9);
  return clamp(20 * Math.log10(Math.max(mag, 1e-5)), -36, 24);
}

export function computeCompositeEqResponseDb(
  freqHz: number,
  hpfEnabled: boolean,
  hpfFreq: number,
  eqEnabled: boolean,
  bands: EqBand[]
): number {
  let totalDb = 0;
  if (hpfEnabled) {
    totalDb += computeBiquadMagnitudeDb('highpass', freqHz, hpfFreq, 0, 0.707);
  }
  if (eqEnabled) {
    for (const b of bands) {
      if (Math.abs(b.gain) < 0.01) continue;
      totalDb += computeBiquadMagnitudeDb(b.type, freqHz, b.freq, b.gain, b.q);
    }
  }
  return clamp(totalDb, -30, 24);
}

/**
 * Exact static compressor transfer curve (dBFS in -> dBFS out) + gain reduction.
 */
export function computeCompressorTransfer(
  inputDb: number,
  thresholdDb: number,
  ratio: number,
  makeupDb: number,
  enabled: boolean
): { outputDb: number; gainReductionDb: number } {
  if (!enabled || ratio <= 1) {
    return { outputDb: clamp(inputDb, -60, 6), gainReductionDb: 0 };
  }
  if (inputDb <= thresholdDb) {
    return {
      outputDb: clamp(inputDb + makeupDb, -60, 6),
      gainReductionDb: 0,
    };
  }
  const over = inputDb - thresholdDb;
  const compressedOver = over / ratio;
  const gainReductionDb = round2(over - compressedOver);
  const outputDb = clamp(thresholdDb + compressedOver + makeupDb, -60, 6);
  return { outputDb: round2(outputDb), gainReductionDb };
}

export function freqToNormalizedLog(freqHz: number, minHz = 20, maxHz = 20000): number {
  const safe = clamp(freqHz, minHz, maxHz);
  return Math.log10(safe / minHz) / Math.log10(maxHz / minHz);
}

export function normalizedLogToFreq(norm: number, minHz = 20, maxHz = 20000): number {
  const safe = clamp(norm, 0, 1);
  return minHz * Math.pow(maxHz / minHz, safe);
}
