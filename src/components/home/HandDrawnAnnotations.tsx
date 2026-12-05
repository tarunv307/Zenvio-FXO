import React, { useEffect, useRef } from 'react';

interface HandDrawnAnnotationsProps {
  animate?: boolean;
}

/**
 * Zenvio Blue handwritten notes & curved SVG arrows framing the hero carousel.
 * Never overlaps headline text; simplified on mobile to prevent crowding or overflow.
 */
export function HandDrawnAnnotations({ animate = true }: HandDrawnAnnotationsProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!animate || reduced || typeof el.animate !== 'function') {
      return;
    }

    const notes = el.querySelectorAll<HTMLElement>('[data-note]');
    notes.forEach((note, idx) => {
      note.animate(
        [
          { opacity: 0, transform: 'translateY(6px) scale(0.95)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ],
        {
          duration: 420,
          delay: 540 + idx * 90,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'both',
        }
      );
    });

    const paths = el.querySelectorAll<SVGPathElement>('[data-stroke-path]');
    paths.forEach((path, idx) => {
      const length = typeof path.getTotalLength === 'function' ? path.getTotalLength() : 120;
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = `${length}`;
      path.animate(
        [{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
        {
          duration: 550,
          delay: 600 + idx * 100,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'both',
        }
      );
    });
  }, [animate]);

  return (
    <div ref={wrapperRef} aria-hidden="true" className="pointer-events-none select-none">
      {/* Desktop & Tablet perimeter annotations positioned around the carousel (never crossing headline) */}
      <div className="hidden md:block">
        {/* Top-left annotation: "One platform" */}
        <div
          data-note
          className="absolute -top-3 left-4 lg:left-10 flex items-center gap-1.5 text-[#2563EB] z-[160]"
        >
          <span className="font-hand text-2xl lg:text-[26px] font-semibold leading-none -rotate-6 tracking-wide">
            One platform
          </span>
          <svg width="46" height="36" viewBox="0 0 46 36" fill="none" className="mt-2">
            <path
              data-stroke-path
              d="M4 6C16 4 28 12 36 28"
              stroke="#2563EB"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              data-stroke-path
              d="M29 25L36.5 29L39 20.5"
              stroke="#2563EB"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Top-right annotation: "Create more" */}
        <div
          data-note
          className="absolute -top-3 right-4 lg:right-10 flex items-center gap-1.5 text-[#1D4ED8] z-[160]"
        >
          <svg width="46" height="36" viewBox="0 0 46 36" fill="none" className="mt-2">
            <path
              data-stroke-path
              d="M42 6C30 4 18 12 10 28"
              stroke="#1D4ED8"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              data-stroke-path
              d="M7 20.5L9.5 29L17 25"
              stroke="#1D4ED8"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-hand text-2xl lg:text-[26px] font-semibold leading-none rotate-6 tracking-wide">
            Create more
          </span>
        </div>

        {/* Bottom-right annotation: "Explore tools" */}
        <div
          data-note
          className="hidden lg:flex absolute -bottom-4 right-16 items-center gap-1.5 text-[#2563EB] z-[160]"
        >
          <svg width="42" height="30" viewBox="0 0 42 30" fill="none" className="-mt-2">
            <path
              data-stroke-path
              d="M36 18C26 24 14 20 6 8"
              stroke="#2563EB"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              data-stroke-path
              d="M4 15L5.5 7L13 10"
              stroke="#2563EB"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-hand text-2xl font-semibold leading-none -rotate-3 tracking-wide">
            Explore tools
          </span>
        </div>
      </div>

      {/* Simplified Mobile Annotation */}
      <div className="md:hidden flex items-center justify-center gap-2 mt-1 text-[#2563EB]">
        <span className="font-hand text-lg font-semibold -rotate-2">Drag to explore tools</span>
        <svg width="24" height="14" viewBox="0 0 24 14" fill="none">
          <path
            d="M2 7H20M15 2L21 7L15 12"
            stroke="#2563EB"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
