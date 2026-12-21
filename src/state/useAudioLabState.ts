import { useCallback, useEffect, useRef, useState } from 'react';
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
  ModuleTab,
  MonitorBusId,
  SignalBlockId,
  SignalSourceMode,
  SubConfig,
  SubgroupId,
  SubgroupState,
  VenueId,
} from '../types/audio';
import { VENUE_PRESETS, clamp, createDefaultStageElements, round2 } from '../audio/acousticsMath';
import { LiveBandEngine } from '../audio/LiveBandEngine';
import {
  CHANNEL_ORDER,
  REFERENCE_PRO_PATCHES,
  createInitialAudioLabState,
  saveMissionProgress,
} from './presets';

const EMPTY_CHANNEL_METERS: Record<ChannelId, ChannelMeters> = {
  kick: { preampDb: -60, postHpfDb: -60, postGateDb: -60, postEqDb: -60, postCompDb: -60, postFaderDb: -60, gainReductionDb: 0, gateOpen: true, clip: false },
  snare: { preampDb: -60, postHpfDb: -60, postGateDb: -60, postEqDb: -60, postCompDb: -60, postFaderDb: -60, gainReductionDb: 0, gateOpen: true, clip: false },
  bass: { preampDb: -60, postHpfDb: -60, postGateDb: -60, postEqDb: -60, postCompDb: -60, postFaderDb: -60, gainReductionDb: 0, gateOpen: true, clip: false },
  keys: { preampDb: -60, postHpfDb: -60, postGateDb: -60, postEqDb: -60, postCompDb: -60, postFaderDb: -60, gainReductionDb: 0, gateOpen: true, clip: false },
  vocal: { preampDb: -60, postHpfDb: -60, postGateDb: -60, postEqDb: -60, postCompDb: -60, postFaderDb: -60, gainReductionDb: 0, gateOpen: true, clip: false },
  choir: { preampDb: -60, postHpfDb: -60, postGateDb: -60, postEqDb: -60, postCompDb: -60, postFaderDb: -60, gainReductionDb: 0, gateOpen: true, clip: false },
};

const EMPTY_MASTER_METERS: MasterMeters = {
  leftDb: -60,
  rightDb: -60,
  limiterGrDb: 0,
  clip: false,
  iem1Db: -60,
  iem2Db: -60,
  wedgeDb: -60,
};

export function useAudioLabState() {
  const [state, setState] = useState<AudioLabState>(() => createInitialAudioLabState());
  const engineRef = useRef<LiveBandEngine | null>(null);
  const metersRef = useRef<{ channels: Record<ChannelId, ChannelMeters>; master: MasterMeters }>({
    channels: EMPTY_CHANNEL_METERS,
    master: EMPTY_MASTER_METERS,
  });
  const [metersUi, setMetersUi] = useState(metersRef.current);

  // Create engine once
  if (!engineRef.current) {
    engineRef.current = new LiveBandEngine();
  }

  // Cleanup Web Audio on unmount
  useEffect(() => {
    const engine = engineRef.current;
    return () => {
      engine?.dispose();
    };
  }, []);

  // Sync audio graph whenever state changes
  useEffect(() => {
    engineRef.current?.syncState(state);
  }, [state]);

  // Throttled meter polling (~18 Hz) for smooth LED bars without choking React or headless renders
  useEffect(() => {
    if (!state.isPlaying) {
      metersRef.current = { channels: EMPTY_CHANNEL_METERS, master: EMPTY_MASTER_METERS };
      setMetersUi(metersRef.current);
      return;
    }

    const timer = window.setInterval(() => {
      if (!engineRef.current) return;
      const latest = engineRef.current.readMetersAndProcessGates();
      metersRef.current = latest;
      setMetersUi(latest);
    }, 55);

    return () => window.clearInterval(timer);
  }, [state.isPlaying]);

  // Actions
  const setActiveTab = useCallback((activeTab: ModuleTab) => {
    setState((prev) => ({ ...prev, activeTab }));
  }, []);

  const togglePlay = useCallback(() => {
    setState((prev) => {
      const nextPlaying = !prev.isPlaying;
      const nextState: AudioLabState = {
        ...prev,
        isPlaying: nextPlaying,
        panicMuted: nextPlaying ? false : prev.panicMuted,
      };
      void engineRef.current?.setPlaying(nextPlaying, nextState);
      return nextState;
    });
  }, []);

  const togglePanicMute = useCallback(() => {
    setState((prev) => ({ ...prev, panicMuted: !prev.panicMuted }));
  }, []);

  const setSourceMode = useCallback((sourceMode: SignalSourceMode) => {
    setState((prev) => ({ ...prev, sourceMode }));
  }, []);

  const setSineFreqHz = useCallback((sineFreqHz: number) => {
    setState((prev) => ({ ...prev, sineFreqHz: clamp(Math.round(sineFreqHz), 20, 16000) }));
  }, []);

  const setMonitorBus = useCallback((monitorBus: MonitorBusId) => {
    setState((prev) => ({ ...prev, monitorBus }));
  }, []);

  const setSelectedChannelId = useCallback((selectedChannelId: ChannelId) => {
    setState((prev) => ({ ...prev, selectedChannelId }));
  }, []);

  const setSelectedBlock = useCallback((selectedBlock: SignalBlockId) => {
    setState((prev) => ({ ...prev, selectedBlock }));
  }, []);

  const toggleGuideMode = useCallback(() => {
    setState((prev) => ({ ...prev, guideMode: !prev.guideMode }));
  }, []);

  const toggleAbCompare = useCallback(() => {
    setState((prev) => ({ ...prev, abCompareRef: !prev.abCompareRef }));
  }, []);

  const applyReferenceToSelected = useCallback(() => {
    setState((prev) => {
      const cid = prev.selectedChannelId;
      const ref = REFERENCE_PRO_PATCHES[cid];
      return {
        ...prev,
        abCompareRef: false,
        channels: {
          ...prev.channels,
          [cid]: {
            ...prev.channels[cid],
            hpfEnabled: ref.hpfEnabled,
            hpfFreq: ref.hpfFreq,
            eqEnabled: ref.eqEnabled,
            eqBands: ref.eqBands.map((b) => ({ ...b })),
            compEnabled: ref.compEnabled,
            compThreshold: ref.compThreshold,
            compRatio: ref.compRatio,
            compAttackMs: ref.compAttackMs,
            compReleaseMs: ref.compReleaseMs,
            compMakeupDb: ref.compMakeupDb,
          },
        },
      };
    });
  }, []);

  const updateChannel = useCallback((cid: ChannelId, patch: Partial<ChannelState>) => {
    setState((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [cid]: { ...prev.channels[cid], ...patch },
      },
    }));
  }, []);

  const updateChannelEqBand = useCallback(
    (cid: ChannelId, bandIndex: number, patch: Partial<EqBand>) => {
      setState((prev) => {
        const ch = prev.channels[cid];
        const nextBands = ch.eqBands.map((b, i) => (i === bandIndex ? { ...b, ...patch } : b));
        return {
          ...prev,
          channels: {
            ...prev.channels,
            [cid]: { ...ch, eqBands: nextBands },
          },
        };
      });
    },
    []
  );

  const updateChannelSend = useCallback(
    (cid: ChannelId, sendKey: keyof ChannelState['sends'], value: number) => {
      setState((prev) => {
        const ch = prev.channels[cid];
        return {
          ...prev,
          channels: {
            ...prev.channels,
            [cid]: {
              ...ch,
              sends: { ...ch.sends, [sendKey]: clamp(value, 0, 1) },
            },
          },
        };
      });
    },
    []
  );

  const toggleChannelSendMode = useCallback(
    (cid: ChannelId, sendKey: keyof ChannelState['sendModes']) => {
      setState((prev) => {
        const ch = prev.channels[cid];
        const nextMode = ch.sendModes[sendKey] === 'pre' ? 'post' : 'pre';
        return {
          ...prev,
          channels: {
            ...prev.channels,
            [cid]: {
              ...ch,
              sendModes: { ...ch.sendModes, [sendKey]: nextMode },
            },
          },
        };
      });
    },
    []
  );

  const updateBusEq = useCallback(
    (busId: 'foh' | 'iem1' | 'iem2' | 'wedge', patch: Partial<BusEqState>) => {
      setState((prev) => ({
        ...prev,
        busEqs: {
          ...prev.busEqs,
          [busId]: { ...prev.busEqs[busId], ...patch },
        },
      }));
    },
    []
  );

  const updateSubgroup = useCallback((sid: SubgroupId, patch: Partial<SubgroupState>) => {
    setState((prev) => ({
      ...prev,
      subgroups: {
        ...prev.subgroups,
        [sid]: { ...prev.subgroups[sid], ...patch },
      },
    }));
  }, []);

  const updateDca = useCallback((did: DcaId, patch: Partial<DcaState>) => {
    setState((prev) => ({
      ...prev,
      dcas: {
        ...prev.dcas,
        [did]: { ...prev.dcas[did], ...patch },
      },
    }));
  }, []);

  const updateMatrix = useCallback((mid: MatrixId, patch: Partial<MatrixState>) => {
    setState((prev) => {
      const nextMatrix = { ...prev.matrices[mid], ...patch };
      // Keep Delay Towers Matrix delayMs in sync with Module 1 Stage delayTowerMs!
      const nextStage =
        mid === 'delays' && typeof patch.delayMs === 'number'
          ? { ...prev.stage, delayTowerMs: round2(clamp(patch.delayMs, 0, 200)) }
          : prev.stage;
      return {
        ...prev,
        matrices: { ...prev.matrices, [mid]: nextMatrix },
        stage: nextStage,
      };
    });
  }, []);

  const setMasterFaderDb = useCallback((masterFaderDb: number) => {
    setState((prev) => ({ ...prev, masterFaderDb: clamp(masterFaderDb, -60, 6) }));
  }, []);

  const setMasterLimiterThresholdDb = useCallback((masterLimiterThresholdDb: number) => {
    setState((prev) => ({
      ...prev,
      masterLimiterThresholdDb: clamp(masterLimiterThresholdDb, -18, 0),
    }));
  }, []);

  const setFxReturnDb = useCallback((fx: 'reverb' | 'delay', db: number) => {
    setState((prev) =>
      fx === 'reverb'
        ? { ...prev, fxReverbReturnDb: clamp(db, -60, 6) }
        : { ...prev, fxDelayReturnDb: clamp(db, -60, 6) }
    );
  }, []);

  // Stage / Module 1 Actions
  const setVenue = useCallback((venueId: VenueId) => {
    const preset = VENUE_PRESETS[venueId];
    setState((prev) => ({
      ...prev,
      stage: {
        ...prev.stage,
        venueId,
        elements: createDefaultStageElements(preset),
      },
    }));
  }, []);

  const setSubConfig = useCallback((subConfig: SubConfig) => {
    setState((prev) => ({
      ...prev,
      stage: { ...prev.stage, subConfig },
    }));
  }, []);

  const setStageDelayTowerMs = useCallback((delayMs: number) => {
    const clamped = round2(clamp(delayMs, 0, 200));
    setState((prev) => ({
      ...prev,
      stage: { ...prev.stage, delayTowerMs: clamped },
      matrices: {
        ...prev.matrices,
        delays: { ...prev.matrices.delays, delayMs: clamped },
      },
    }));
  }, []);

  const updateStageSettings = useCallback(
    (patch: Partial<Pick<AudioLabState['stage'], 'showWavefronts' | 'showHeatmap' | 'inspectFreqHz' | 'haasOffsetMs'>>) => {
      setState((prev) => ({
        ...prev,
        stage: { ...prev.stage, ...patch },
      }));
    },
    []
  );

  const moveStageElement = useCallback((elementId: string, x: number, y: number) => {
    setState((prev) => {
      const venue = VENUE_PRESETS[prev.stage.venueId];
      const cx = round2(clamp(x, 0.5, venue.widthM - 0.5));
      const cy = round2(clamp(y, 0.5, venue.lengthM - 0.5));
      return {
        ...prev,
        stage: {
          ...prev.stage,
          elements: prev.stage.elements.map((el) =>
            el.id === elementId ? { ...el, x: cx, y: cy } : el
          ),
        },
      };
    });
  }, []);

  const toggleStageElement = useCallback((elementId: string) => {
    setState((prev) => ({
      ...prev,
      stage: {
        ...prev.stage,
        elements: prev.stage.elements.map((el) =>
          el.id === elementId && el.kind !== 'listener' ? { ...el, enabled: !el.enabled } : el
        ),
      },
    }));
  }, []);

  const resetStageLayout = useCallback(() => {
    setState((prev) => {
      const preset = VENUE_PRESETS[prev.stage.venueId];
      return {
        ...prev,
        stage: {
          ...prev.stage,
          elements: createDefaultStageElements(preset),
          delayTowerMs: 0,
        },
        matrices: {
          ...prev.matrices,
          delays: { ...prev.matrices.delays, delayMs: 0 },
        },
      };
    });
  }, []);

  const loadCustomAudioFile = useCallback(async (cid: ChannelId, file: File) => {
    const ok = await engineRef.current?.loadCustomTrack(cid, file);
    if (ok) {
      setState((prev) => ({
        ...prev,
        channels: {
          ...prev.channels,
          [cid]: { ...prev.channels[cid], customAudioName: file.name },
        },
      }));
    }
    return Boolean(ok);
  }, []);

  const clearCustomAudioFile = useCallback((cid: ChannelId) => {
    engineRef.current?.clearCustomTrack(cid);
    setState((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [cid]: { ...prev.channels[cid], customAudioName: null },
      },
    }));
  }, []);

  const resetAllSolos = useCallback(() => {
    setState((prev) => {
      const nextChannels = { ...prev.channels };
      for (const cid of CHANNEL_ORDER) {
        nextChannels[cid] = { ...nextChannels[cid], solo: false };
      }
      return { ...prev, channels: nextChannels };
    });
  }, []);

  const recordMissionScore = useCallback((missionId: string, score: number) => {
    setState((prev) => {
      const completedSet = new Set(prev.missionProgress.completedIds);
      if (score >= 70) completedSet.add(missionId);
      const nextProgress = {
        completedIds: Array.from(completedSet),
        scores: {
          ...prev.missionProgress.scores,
          [missionId]: Math.max(prev.missionProgress.scores[missionId] ?? 0, score),
        },
        lastUpdated: new Date().toISOString(),
      };
      saveMissionProgress(nextProgress);
      return { ...prev, missionProgress: nextProgress };
    });
  }, []);

  return {
    state,
    meters: metersUi,
    engine: engineRef.current,
    actions: {
      setActiveTab,
      togglePlay,
      togglePanicMute,
      setSourceMode,
      setSineFreqHz,
      setMonitorBus,
      setSelectedChannelId,
      setSelectedBlock,
      toggleGuideMode,
      toggleAbCompare,
      applyReferenceToSelected,
      updateChannel,
      updateChannelEqBand,
      updateChannelSend,
      toggleChannelSendMode,
      updateBusEq,
      updateSubgroup,
      updateDca,
      updateMatrix,
      setMasterFaderDb,
      setMasterLimiterThresholdDb,
      setFxReturnDb,
      setVenue,
      setSubConfig,
      setStageDelayTowerMs,
      updateStageSettings,
      moveStageElement,
      toggleStageElement,
      resetStageLayout,
      loadCustomAudioFile,
      clearCustomAudioFile,
      resetAllSolos,
      recordMissionScore,
    },
  };
}
