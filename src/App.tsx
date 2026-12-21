import { Headphones, Pause, Play, VolumeX } from 'lucide-react';
import type { ModuleTab, MonitorBusId, SignalSourceMode } from './types/audio';
import { useAudioLabState } from './state/useAudioLabState';
import { StageAcousticModule } from './components/stage/StageAcousticModule';
import { ConsoleModule } from './components/console/ConsoleModule';
import { HardwareGuidePlaceholder } from './components/placeholders/HardwareGuidePlaceholder';
import { MissionsPlaceholder } from './components/placeholders/MissionsPlaceholder';
import { MeterBar } from './components/ui/MeterBar';

const NAV_TABS: Array<{ id: ModuleTab; label: string }> = [
  { id: 'stage', label: 'Escenario y Acústica' },
  { id: 'console', label: 'Consola y Ruteo' },
  { id: 'hardware', label: 'Guía de Hardware' },
  { id: 'missions', label: 'Misiones en Vivo' },
];

const SOURCE_MODES: Array<{ id: SignalSourceMode; label: string }> = [
  { id: 'band', label: 'Banda en Vivo' },
  { id: 'pink_noise', label: 'Ruido Rosa' },
  { id: 'sine', label: 'Senoidal' },
  { id: 'impulse', label: 'Impulso' },
];

const MONITOR_BUSES: Array<{ id: MonitorBusId; label: string }> = [
  { id: 'foh', label: 'FOH Público' },
  { id: 'iem1', label: 'IEM Cantante' },
  { id: 'iem2', label: 'IEM Baterista' },
  { id: 'wedge', label: 'Monitor Piso' },
  { id: 'pfl', label: 'Solo PFL' },
];

export default function App() {
  const { state, meters, engine, actions } = useAudioLabState();

  return (
    <div
      className="min-h-screen bg-[#0A0B0E] text-[#F1F3F5] flex flex-col"
      data-playing={state.isPlaying ? 'true' : 'false'}
      data-panic={state.panicMuted ? 'true' : 'false'}
    >
      {/* Top Bar: Clean 3-Zone Contract (Brand — 4 Single-Line Tabs — Panic Kill-Switch) */}
      <header className="sticky top-0 z-40 border-b border-[#262B36] bg-[#0D0F14]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 md:gap-8 md:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => actions.setActiveTab('stage')}
            className="text-base font-bold tracking-tight text-[#F1F3F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF5722]"
          >
            Aetheris Audio Lab
          </button>

          {/* Zone 2: 4 Clean Navigation Tabs */}
          <nav
            aria-label="Módulos principales"
            className="flex items-center gap-4 overflow-x-auto md:gap-7"
          >
            {NAV_TABS.map((tab) => {
              const active = state.activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => actions.setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1 text-xs md:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF5722] ${
                    active ? 'text-[#F1F3F5]' : 'text-[#8B95A5] hover:text-[#E5E9F0]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-[#FF5722]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Always-Visible Panic / Silence Safety Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={actions.togglePanicMute}
              aria-pressed={state.panicMuted}
              className={`inline-flex items-center gap-2 rounded px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white ${
                state.panicMuted
                  ? 'bg-[#EF4444] text-white'
                  : 'border border-[#EF4444]/60 bg-[#EF4444]/15 text-[#FCA5A5] hover:bg-[#EF4444] hover:text-white'
              }`}
            >
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              {state.panicMuted ? 'Audio Silenciado' : 'Pánico / Silenciar'}
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Global Audio Engine Transport, Calibration Source & Monitor Bus Selector */}
      <div className="border-b border-[#222631] bg-[#11131A]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:px-6">
          {/* Play/Pause + Source Mode */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={actions.togglePlay}
              className={`inline-flex items-center gap-2 rounded px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                state.isPlaying
                  ? 'bg-[#10B981] text-[#0A0B0E] hover:bg-[#34D399]'
                  : 'bg-[#FF5722] text-white hover:bg-[#FF7043]'
              }`}
            >
              {state.isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pausar Audio
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Reproducir Banda
                </>
              )}
            </button>

            {/* Source switcher */}
            <div
              role="group"
              aria-label="Fuente de señal del motor de audio"
              className="flex items-center gap-1 rounded border border-[#262B36] bg-[#0B0D12] p-0.5"
            >
              {SOURCE_MODES.map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => actions.setSourceMode(src.id)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    state.sourceMode === src.id
                      ? 'bg-[#232836] text-[#F1F3F5]'
                      : 'text-[#8B95A5] hover:text-white'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>

            {/* Adjustable Sine Frequency when Sine calibration is active */}
            {state.sourceMode === 'sine' && (
              <div className="flex items-center gap-2 rounded border border-[#262B36] bg-[#0B0D12] px-2.5 py-1 text-xs font-mono">
                <label htmlFor="sine-freq-global" className="text-[#8B95A5]">
                  Freq:
                </label>
                <input
                  id="sine-freq-global"
                  type="range"
                  min={40}
                  max={8000}
                  step={10}
                  value={state.sineFreqHz}
                  onChange={(e) => actions.setSineFreqHz(Number(e.target.value))}
                  className="studio-slider w-24"
                />
                <span className="w-16 text-right text-[#06B6D4] tabular-nums">
                  {state.sineFreqHz} Hz
                </span>
              </div>
            )}
          </div>

          {/* Listening Bus Selector (FOH vs IEM vs Wedge vs PFL) + Master Output Peak Meter */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Headphones className="h-3.5 w-3.5 text-[#8B95A5]" aria-hidden="true" />
              <span className="text-[11px] text-[#8B95A5] whitespace-nowrap">Monitorizar:</span>
              <div
                role="group"
                aria-label="Selector de punto de escucha"
                className="flex items-center gap-0.5 rounded border border-[#262B36] bg-[#0B0D12] p-0.5"
              >
                {MONITOR_BUSES.map((bus) => (
                  <button
                    key={bus.id}
                    type="button"
                    onClick={() => actions.setMonitorBus(bus.id)}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      state.monitorBus === bus.id
                        ? bus.id === 'foh'
                          ? 'bg-[#06B6D4]/20 text-[#22D3EE]'
                          : bus.id === 'pfl'
                            ? 'bg-[#10B981]/20 text-[#34D399]'
                            : 'bg-[#F59E0B]/20 text-[#FCD34D]'
                        : 'text-[#8B95A5] hover:text-white'
                    }`}
                  >
                    {bus.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden xl:block w-36">
              <MeterBar
                db={Math.max(meters.master.leftDb, meters.master.rightDb)}
                orientation="horizontal"
                label="OUT"
                showValue
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 md:px-6">
        {state.activeTab === 'stage' && (
          <StageAcousticModule
            state={state}
            onSetVenue={actions.setVenue}
            onSetSubConfig={actions.setSubConfig}
            onSetDelayTowerMs={actions.setStageDelayTowerMs}
            onUpdateStageSettings={actions.updateStageSettings}
            onMoveElement={actions.moveStageElement}
            onToggleElement={actions.toggleStageElement}
            onResetLayout={actions.resetStageLayout}
            onGoToDelayMatrix={() => {
              actions.setSelectedBlock('matrices');
              actions.setActiveTab('console');
            }}
          />
        )}

        {state.activeTab === 'console' && (
          <ConsoleModule
            state={state}
            meters={meters}
            engine={engine}
            onSelectChannel={actions.setSelectedChannelId}
            onSelectBlock={actions.setSelectedBlock}
            onUpdateChannel={actions.updateChannel}
            onUpdateEqBand={actions.updateChannelEqBand}
            onUpdateSend={actions.updateChannelSend}
            onToggleSendMode={actions.toggleChannelSendMode}
            onUpdateBusEq={actions.updateBusEq}
            onUpdateSubgroup={actions.updateSubgroup}
            onUpdateDca={actions.updateDca}
            onUpdateMatrix={actions.updateMatrix}
            onSetMasterFader={actions.setMasterFaderDb}
            onSetMasterLimiter={actions.setMasterLimiterThresholdDb}
            onSetFxReturn={actions.setFxReturnDb}
            onToggleGuideMode={actions.toggleGuideMode}
            onToggleAbCompare={actions.toggleAbCompare}
            onApplyReference={actions.applyReferenceToSelected}
            onLoadCustomAudio={actions.loadCustomAudioFile}
            onClearCustomAudio={actions.clearCustomAudioFile}
            onResetSolos={actions.resetAllSolos}
          />
        )}

        {state.activeTab === 'hardware' && (
          <HardwareGuidePlaceholder
            state={state}
            onNavigateTab={actions.setActiveTab}
          />
        )}

        {state.activeTab === 'missions' && (
          <MissionsPlaceholder
            state={state}
            onNavigateTab={actions.setActiveTab}
          />
        )}
      </main>
    </div>
  );
}
