import { ArrowRight } from 'lucide-react';
import type { AudioLabState, ModuleTab } from '../../types/audio';
import { VENUE_PRESETS, computeListenerAcousticResponse } from '../../audio/acousticsMath';

interface MissionsPlaceholderProps {
  state: AudioLabState;
  onNavigateTab: (tab: ModuleTab) => void;
}

const MISSION_BLUEPRINTS = [
  {
    id: 'm1_feedback',
    index: 'M1',
    title: 'Caza de Feedback en Monitores',
    target: 'Escuchar bus Monitor Piso, ubicar pico de 2.5 kHz y aplicar corte estrecho (Q alto) sin afectar FOH.',
  },
  {
    id: 'm2_delay',
    index: 'M2',
    title: 'Alineación de Torres de Delay',
    target: 'Medir distancia en Módulo 1 y ajustar la Matriz de Delay dentro de ±3 ms del objetivo físico.',
  },
  {
    id: 'm3_kick_bass',
    index: 'M3',
    title: 'Separar Bombo y Bajo (EQ Complementaria)',
    target: 'Aplicar HPF en Voz/Teclas y abrir espacio limpio entre Bombo (60–80 Hz) y Bajo.',
  },
  {
    id: 'm4_iem_crisis',
    index: 'M4',
    title: 'Crisis de IEM en Vivo',
    target: 'Detectar envío de IEM 1 en Post-Fader y conmutarlo a Pre-Fader para estabilizar la mezcla del cantante.',
  },
  {
    id: 'm5_gain_limiter',
    index: 'M5',
    title: 'Gain Staging y Protección Master',
    target: 'Corregir ganancia saturada en Preamp, nivelar fader y ajustar Limitador Master seguro.',
  },
  {
    id: 'm6_field_quiz',
    index: 'M6',
    title: 'Diagnóstico Rápido de Campo (8 Casos)',
    target: 'Evaluación situacional cronometrada sobre cables, cajas DI, patrones polares y acústica.',
  },
];

export function MissionsPlaceholder({
  state,
  onNavigateTab,
}: MissionsPlaceholderProps) {
  const venue = VENUE_PRESETS[state.stage.venueId];
  const ac = computeListenerAcousticResponse(
    state.stage.elements,
    venue,
    state.stage.subConfig,
    state.stage.delayTowerMs,
    state.stage.haasOffsetMs
  );
  const completedCount = state.missionProgress.completedIds.length;

  return (
    <div className="space-y-5">
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-xl font-semibold tracking-tight text-[#F1F3F5]">
              Módulo 4 · Pruebas Técnicas y Misiones en Vivo
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#9AA4B2]">
              Motor de validación enlazado directamente al estado en tiempo real del Escenario
              (Módulo 1), la Consola (Módulo 2) y persistencia local en{' '}
              <span className="font-mono text-[#C8D0DC]">localStorage</span>. Listo para activar las
              6 misiones interactivas y diagnósticos técnicos en la siguiente etapa.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('stage')}
              className="inline-flex items-center gap-1.5 rounded border border-[#343B4B] bg-[#181B23] px-3 py-2 text-xs font-medium text-[#F1F3F5] hover:border-[#06B6D4] transition-colors whitespace-nowrap"
            >
              Ir a Escenario
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('console')}
              className="inline-flex items-center gap-1.5 rounded border border-[#343B4B] bg-[#181B23] px-3 py-2 text-xs font-medium text-[#F1F3F5] hover:border-[#FF5722] transition-colors whitespace-nowrap"
            >
              Ir a Consola
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live Telemetry Readout proving live hook into Stage & Console state */}
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#262B36] pt-3.5 text-xs font-mono text-[#9AA4B2] tabular-nums">
          <span>
            Progreso guardado: <strong className="text-[#10B981]">{completedCount} / 6</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Delay Torres actual:{' '}
            <strong className="text-[#FF5722]">{state.matrices.delays.delayMs.toFixed(1)} ms</strong>{' '}
            (Obj. {ac.recommendedDelayMs.toFixed(1)} ms)
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Voz IEM 1:{' '}
            <strong className="text-[#06B6D4]">
              {state.channels.vocal.sendModes.iem1.toUpperCase()}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Limitador Master:{' '}
            <strong className="text-[#F1F3F5]">{state.masterLimiterThresholdDb.toFixed(1)} dBFS</strong>
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {MISSION_BLUEPRINTS.map((m) => {
          const done = state.missionProgress.completedIds.includes(m.id);
          return (
            <article
              key={m.id}
              className="flex flex-col justify-between rounded-md border border-[#262B36] bg-[#12141A] p-4"
            >
              <div>
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-[#FF5722]">{m.index}</span>
                  <span className={done ? 'text-[#10B981]' : 'text-[#6B768A]'}>
                    {done ? '● Completada' : '○ Pendiente'}
                  </span>
                </div>
                <h2 className="mt-1.5 text-sm font-semibold text-[#F1F3F5]">{m.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-[#9AA4B2]">{m.target}</p>
              </div>
              <div className="mt-4 border-t border-[#222631] pt-2.5 text-[11px] font-mono text-[#6B768A]">
                Validación conectada a estado global
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
