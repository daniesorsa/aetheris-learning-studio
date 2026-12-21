import { ArrowRight } from 'lucide-react';
import type { AudioLabState, ModuleTab } from '../../types/audio';
import { VENUE_PRESETS } from '../../audio/acousticsMath';

interface HardwareGuidePlaceholderProps {
  state: AudioLabState;
  onNavigateTab: (tab: ModuleTab) => void;
}

const HARDWARE_TOPICS = [
  {
    index: '01',
    title: 'Cables, Conectores y Señales Balanceadas',
    summary:
      'XLR, TRS, TS no balanceado (<6m), Speakon, RCA, redes Dante/AES50 y mini-simulador de Caja Directa (DI Activa vs Pasiva).',
  },
  {
    index: '02',
    title: 'Micrófonos y Diagrama Polar Interactivo',
    summary:
      'Dinámicos, Condensadores (+48V), Cinta y Pinza. Rueda de patrón polar para rotar un monitor de piso y hallar el punto nulo exacto (180° vs 126°).',
  },
  {
    index: '03',
    title: 'Instrumentos y Técnicas de Captación',
    summary:
      'Flujo real de conexión y microfonía para voz, batería, bajo, guitarras, teclados y secuencias (DI vs micrófono, mono vs estéreo).',
  },
  {
    index: '04',
    title: 'Comparativa de Consolas en Vivo',
    summary:
      'Analógicas, Digitales con faders motorizados y Consolas Rack/Tablet: flujo de trabajo, recall y criterios de selección.',
  },
  {
    index: '05',
    title: 'Estrategias por Escenario y Recinto',
    summary:
      'Soluciones prácticas para tarimas ruidosas, iglesias reverberantes, teatros tratados y festivales al aire libre.',
  },
];

export function HardwareGuidePlaceholder({
  state,
  onNavigateTab,
}: HardwareGuidePlaceholderProps) {
  const venue = VENUE_PRESETS[state.stage.venueId];
  const selectedChannel = state.channels[state.selectedChannelId];

  return (
    <div className="space-y-5">
      <section className="rounded-md border border-[#262B36] bg-[#12141A] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-xl font-semibold tracking-tight text-[#F1F3F5]">
              Módulo 3 · Enciclopedia Interactiva de Hardware y Sistemas
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#9AA4B2]">
              Estructura modular conectada al estado global de Aetheris Audio Lab, lista para
              desplegar los diagramas SVG interactivos, el simulador de Caja Directa (DI) y el
              laboratorio de patrones polares en la siguiente fase.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('console')}
            className="inline-flex items-center gap-2 rounded border border-[#343B4B] bg-[#181B23] px-3.5 py-2 text-xs font-medium text-[#F1F3F5] hover:border-[#FF5722] transition-colors whitespace-nowrap"
          >
            Volver a Consola
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Live connection check with shared global state */}
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#262B36] pt-3.5 text-xs font-mono text-[#9AA4B2] tabular-nums">
          <span>
            Recinto activo: <strong className="text-[#F1F3F5]">{venue.name}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Canal seleccionado:{' '}
            <strong className="text-[#06B6D4]">
              {selectedChannel.name} ({selectedChannel.phantom48v ? '+48V ON' : '+48V OFF'})
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Subwoofers: <strong className="text-[#A855F7]">{state.stage.subConfig}</strong>
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {HARDWARE_TOPICS.map((topic) => (
          <article
            key={topic.index}
            className="flex flex-col justify-between rounded-md border border-[#262B36] bg-[#12141A] p-4"
          >
            <div>
              <div className="font-mono text-xs text-[#FF5722]">{topic.index}.</div>
              <h2 className="mt-1 text-sm font-semibold text-[#F1F3F5]">{topic.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#9AA4B2]">{topic.summary}</p>
            </div>
            <div className="mt-4 border-t border-[#222631] pt-2.5 text-[11px] font-mono text-[#6B768A]">
              Preparado para fase de diagramas interactivos
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
