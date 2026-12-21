import { useState, useRef, useEffect } from 'react';
import { Info } from 'lucide-react';

interface InfoTipProps {
  title: string;
  content: string;
  align?: 'left' | 'right' | 'center';
}

export function InfoTip({ title, content, align = 'center' }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const posClass =
    align === 'right'
      ? 'right-0'
      : align === 'left'
        ? 'left-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div ref={wrapperRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`Información sobre ${title}`}
        aria-expanded={open}
        className="inline-flex h-5 w-5 items-center justify-center rounded text-[#8B95A5] hover:bg-[#262B36] hover:text-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#FF5722] transition-colors"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={title}
          className={`absolute top-full z-50 mt-2 w-72 rounded-md border border-[#343B4B] bg-[#141720] p-3 text-left shadow-xl ${posClass}`}
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F1F3F5]">{title}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={`Cerrar información de ${title}`}
              className="text-[11px] font-mono text-[#8B95A5] hover:text-white"
            >
              ESC
            </button>
          </div>
          <p className="text-xs leading-relaxed text-[#B4BDCB]">{content}</p>
        </div>
      )}
    </div>
  );
}
