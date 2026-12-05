import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileMinus2,
  Sparkles,
  Presentation,
  QrCode,
  FileText,
  Maximize2,
  Code2,
  FileUser,
  Briefcase,
  Wand2,
  Play,
} from 'lucide-react';

export interface CarouselShowcaseItem {
  id: string;
  title: string;
  categoryLabel: string;
  route: string;
  metric: string;
  accentTone: 'primary' | 'deep' | 'indigo' | 'sky';
  icon: React.ElementType;
  videoSrc?: string;
  posterSrc?: string;
  visualType:
    | 'pdf-compress'
    | 'bg-remove'
    | 'pptx'
    | 'qr'
    | 'ai-summary'
    | 'upscale'
    | 'docx'
    | 'json'
    | 'resume'
    | 'jobs';
}

const SHOWCASE_ITEMS: CarouselShowcaseItem[] = [
  {
    id: 'compress-pdf',
    title: 'PDF Compressor',
    categoryLabel: 'PDF Tools',
    route: '/tools/compress-pdf',
    metric: 'Up to 80% smaller',
    accentTone: 'primary',
    icon: FileMinus2,
    visualType: 'pdf-compress',
  },
  {
    id: 'background-remover',
    title: 'Background Remover',
    categoryLabel: 'Image Tools',
    route: '/tools/background-remover',
    metric: 'Full-Res PNG',
    accentTone: 'deep',
    icon: Sparkles,
    visualType: 'bg-remove',
  },
  {
    id: 'pdf-to-pptx',
    title: 'PDF to PowerPoint',
    categoryLabel: 'Document Studio',
    route: '/tools/pdf-to-pptx',
    metric: 'Editable Slides',
    accentTone: 'indigo',
    icon: Presentation,
    visualType: 'pptx',
  },
  {
    id: 'qr-studio',
    title: 'QR Studio',
    categoryLabel: 'QR Tools',
    route: '/tools/qr-studio',
    metric: 'Vector SVG & PNG',
    accentTone: 'sky',
    icon: QrCode,
    visualType: 'qr',
  },
  {
    id: 'ai-summarizer',
    title: 'AI Summarizer',
    categoryLabel: 'AI Tools',
    route: '/tools/ai-summarizer',
    metric: 'Instant Takeaways',
    accentTone: 'primary',
    icon: Wand2,
    visualType: 'ai-summary',
  },
  {
    id: 'image-upscaler',
    title: 'Image Upscaler',
    categoryLabel: 'Image Tools',
    route: '/tools/image-upscaler',
    metric: '2x & 4x Clarity',
    accentTone: 'deep',
    icon: Maximize2,
    visualType: 'upscale',
  },
  {
    id: 'pdf-to-docx',
    title: 'PDF to Word',
    categoryLabel: 'Document Studio',
    route: '/tools/pdf-to-docx',
    metric: 'Layout Preserved',
    accentTone: 'indigo',
    icon: FileText,
    visualType: 'docx',
  },
  {
    id: 'json-formatter',
    title: 'JSON Formatter',
    categoryLabel: 'Developer Tools',
    route: '/tools/json-formatter',
    metric: 'Validate & Pretty',
    accentTone: 'sky',
    icon: Code2,
    visualType: 'json',
  },
  {
    id: 'resume-builder',
    title: 'Resume Builder',
    categoryLabel: 'Career Tools',
    route: '/tools/resume-builder',
    metric: 'Export Clean PDF',
    accentTone: 'primary',
    icon: FileUser,
    visualType: 'resume',
  },
  {
    id: 'govt-jobs',
    title: 'Govt Jobs Portal',
    categoryLabel: 'Official Sync',
    route: '/jobs',
    metric: '7 Verified Portals',
    accentTone: 'deep',
    icon: Briefcase,
    visualType: 'jobs',
  },
];

function CardArtwork({ item }: { item: CarouselShowcaseItem }) {
  const Icon = item.icon;
  const toneGradient: Record<CarouselShowcaseItem['accentTone'], string> = {
    primary: 'from-[#EFF6FF] via-[#DBEAFE]/70 to-[#FFFFFF]',
    deep: 'from-[#DBEAFE]/80 via-[#EFF6FF] to-[#F8FAFC]',
    indigo: 'from-[#EEF2FF] via-[#EFF6FF] to-[#FFFFFF]',
    sky: 'from-[#E0F2FE]/80 via-[#EFF6FF] to-[#FFFFFF]',
  };

  return (
    <div
      className={`relative w-full h-full bg-gradient-to-b ${toneGradient[item.accentTone]} flex flex-col justify-between p-3.5 sm:p-4 select-none`}
    >
      {/* Top header */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 border border-blue-200/80 text-[10px] font-bold text-[#1D4ED8] truncate">
          {item.categoryLabel}
        </span>
        <div className="size-7 rounded-lg bg-[#2563EB]/10 border border-blue-200/70 flex items-center justify-center text-[#2563EB] shrink-0">
          <Icon className="size-3.5" aria-hidden="true" />
        </div>
      </div>

      {/* Original Abstract Visual Preview (Zenvio Blue & Midnight Slate) */}
      <div className="my-auto py-2">
        {item.visualType === 'pdf-compress' && (
          <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-2.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-semibold text-[#64748B]">
              <span>30.0 MB</span>
              <span className="text-[#2563EB] font-bold">→ 4.2 MB</span>
            </div>
            <div className="h-2 rounded-full bg-[#EFF6FF] overflow-hidden">
              <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA]" />
            </div>
            <div className="grid grid-cols-3 gap-1">
              <span className="text-[9px] text-center py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] font-semibold">Low</span>
              <span className="text-[9px] text-center py-0.5 rounded bg-[#2563EB] text-white font-semibold">Med</span>
              <span className="text-[9px] text-center py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] font-semibold">High</span>
            </div>
          </div>
        )}

        {item.visualType === 'bg-remove' && (
          <div
            className="rounded-xl border border-[#DBEAFE] h-20 sm:h-24 flex items-center justify-center relative overflow-hidden"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
              backgroundSize: '12px 12px',
              backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
              backgroundColor: '#f8fafc',
            }}
          >
            <div className="size-12 rounded-2xl bg-gradient-to-tr from-[#1D4ED8] to-[#60A5FA] ring-4 ring-white flex items-center justify-center text-white">
              <Sparkles className="size-5" />
            </div>
          </div>
        )}

        {item.visualType === 'pptx' && (
          <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-2.5 space-y-1.5">
            <div className="h-2.5 w-3/4 rounded bg-[#0F172A]/85" />
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <div className="h-10 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]" />
              <div className="space-y-1">
                <div className="h-2 w-full rounded bg-[#CBD5E1]" />
                <div className="h-2 w-5/6 rounded bg-[#CBD5E1]" />
                <div className="h-2 w-2/3 rounded bg-[#93C5FD]" />
              </div>
            </div>
          </div>
        )}

        {item.visualType === 'qr' && (
          <div className="rounded-xl bg-white/95 border border-[#DBEAFE] p-2.5 flex items-center justify-center">
            <div className="grid grid-cols-5 gap-1 p-1.5 rounded-lg border border-[#E2E8F0] bg-white">
              {[1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1].map(
                (cell, idx) => (
                  <span
                    key={idx}
                    className={`size-2 sm:size-2.5 rounded-[2px] ${
                      cell ? 'bg-[#0F172A]' : 'bg-[#EFF6FF]'
                    }`}
                  />
                )
              )}
            </div>
          </div>
        )}

        {item.visualType === 'ai-summary' && (
          <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#2563EB]" />
              <div className="h-2 flex-1 rounded bg-[#BFDBFE]" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#2563EB]" />
              <div className="h-2 w-4/5 rounded bg-[#CBD5E1]" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#2563EB]" />
              <div className="h-2 w-3/5 rounded bg-[#CBD5E1]" />
            </div>
          </div>
        )}

        {item.visualType === 'upscale' && (
          <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-2 grid grid-cols-2 gap-1.5 h-20">
            <div className="rounded-lg bg-[#E2E8F0] flex items-end p-1.5">
              <span className="text-[9px] font-bold text-[#475569]">1x</span>
            </div>
            <div className="rounded-lg bg-gradient-to-br from-[#2563EB] to-[#60A5FA] flex items-end justify-end p-1.5">
              <span className="text-[9px] font-bold text-white">4x HD</span>
            </div>
          </div>
        )}

        {item.visualType === 'docx' && (
          <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-2.5 space-y-1.5">
            <div className="h-2.5 w-1/2 rounded bg-[#2563EB]" />
            <div className="h-1.5 w-full rounded bg-[#CBD5E1]" />
            <div className="h-1.5 w-11/12 rounded bg-[#CBD5E1]" />
            <div className="h-1.5 w-4/5 rounded bg-[#CBD5E1]" />
            <div className="h-1.5 w-2/3 rounded bg-[#E2E8F0]" />
          </div>
        )}

        {item.visualType === 'json' && (
          <div className="rounded-xl bg-[#0F172A] p-2.5 font-mono text-[9px] leading-tight text-[#93C5FD] space-y-0.5">
            <div>{'{'}</div>
            <div className="pl-2">
              <span className="text-white">"status"</span>: <span className="text-[#60A5FA]">"valid"</span>,
            </div>
            <div className="pl-2">
              <span className="text-white">"tools"</span>: <span className="text-[#60A5FA]">94</span>
            </div>
            <div>{'}'}</div>
          </div>
        )}

        {item.visualType === 'resume' && (
          <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-2.5 space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="size-6 rounded-full bg-[#2563EB]/15 border border-[#BFDBFE]" />
              <div className="space-y-1 flex-1">
                <div className="h-2 w-2/3 rounded bg-[#0F172A]/80" />
                <div className="h-1.5 w-1/2 rounded bg-[#93C5FD]" />
              </div>
            </div>
            <div className="h-1.5 w-full rounded bg-[#E2E8F0]" />
            <div className="h-1.5 w-5/6 rounded bg-[#E2E8F0]" />
          </div>
        )}

        {item.visualType === 'jobs' && (
          <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold text-[#1D4ED8] bg-[#EFF6FF] px-1.5 py-0.5 rounded">
                UPSC • SSC • RRB
              </span>
            </div>
            <div className="h-2 w-5/6 rounded bg-[#0F172A]/80" />
            <div className="h-1.5 w-2/3 rounded bg-[#94A3B8]" />
          </div>
        )}
      </div>

      {/* Bottom area: Frosted Play Badge (bottom-left) + Title & metric */}
      <div className="space-y-2">
        <div>
          <p className="text-xs sm:text-sm font-bold text-[#0F172A] leading-tight truncate">
            {item.title}
          </p>
          <p className="text-[10px] font-medium text-[#475569] truncate">{item.metric}</p>
        </div>

        <div className="flex items-center justify-between">
          <span
            className="inline-flex items-center justify-center size-7 rounded-full bg-white/75 backdrop-blur-md border border-blue-200/90 text-[#2563EB]"
            aria-hidden="true"
          >
            <Play className="size-3 fill-current ml-0.5" />
          </span>
          <span className="text-[10px] font-semibold text-[#2563EB]">Open →</span>
        </div>
      </div>
    </div>
  );
}

interface CarouselCardMediaProps {
  item: CarouselShowcaseItem;
  reducedMotion: boolean;
}

function CarouselCardMedia({ item, reducedMotion }: CarouselCardMediaProps) {
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !item.videoSrc || videoFailed) return;

    if (reducedMotion) {
      video.pause();
      return;
    }

    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !reducedMotion) {
            video.play().catch(() => {
              // Ignore autoplay restrictions cleanly
            });
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [item.videoSrc, reducedMotion, videoFailed]);

  if (item.videoSrc && !videoFailed) {
    return (
      <div className="relative w-full h-full">
        <video
          ref={videoRef}
          src={item.videoSrc}
          poster={item.posterSrc}
          muted
          loop
          playsInline
          preload="none"
          autoPlay={!reducedMotion}
          onError={() => setVideoFailed(true)}
          className="w-full h-full object-cover"
        />
        <span
          className="absolute bottom-3 left-3 inline-flex items-center justify-center size-7 rounded-full bg-white/75 backdrop-blur-md border border-blue-200/90 text-[#2563EB]"
          aria-hidden="true"
        >
          <Play className="size-3 fill-current ml-0.5" />
        </span>
      </div>
    );
  }

  if (item.posterSrc && videoFailed) {
    return (
      <div className="relative w-full h-full">
        <img
          src={item.posterSrc}
          alt={item.title}
          loading="lazy"
          className="w-full h-full object-cover"
        />
        <span
          className="absolute bottom-3 left-3 inline-flex items-center justify-center size-7 rounded-full bg-white/75 backdrop-blur-md border border-blue-200/90 text-[#2563EB]"
          aria-hidden="true"
        >
          <Play className="size-3 fill-current ml-0.5" />
        </span>
      </div>
    );
  }

  return <CardArtwork item={item} />;
}

export interface CurvedVideoCarouselProps {
  items?: CarouselShowcaseItem[];
}

export function CurvedVideoCarousel({ items = SHOWCASE_ITEMS }: CurvedVideoCarouselProps) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  // Mutable animation physics refs — zero React re-renders during 60fps loop
  const offsetRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const dragDistanceRef = useRef<number>(0);
  const lastPointerXRef = useRef<number>(0);
  const lastMoveTimeRef = useRef<number>(0);
  const pointerIdRef = useRef<number | null>(null);
  const containerWidthRef = useRef<number>(1200);
  const reducedMotionRef = useRef<boolean>(false);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedMotionRef.current = mq.matches;
      setReducedMotion(mq.matches);
    };
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // Measure container width cleanly via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    containerWidthRef.current = el.clientWidth || 1200;

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        containerWidthRef.current = entry.contentRect.width || 1200;
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Main cylindrical layout & momentum animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const applyCylindricalTransforms = () => {
      const vw = containerWidthRef.current || 1200;
      const isMobile = vw < 640;
      const isTablet = vw >= 640 && vw < 1024;

      const cardW = isMobile ? 136 : isTablet ? 174 : 206;
      const cardH = isMobile ? 204 : isTablet ? 250 : 292;
      const spacing = isMobile ? 148 : isTablet ? 188 : 222;
      const count = items.length;
      const totalWidth = count * spacing;
      const halfTotal = totalWidth / 2;
      const curveSpan = Math.max(vw * 0.56, spacing * 2.5);

      for (let i = 0; i < count; i++) {
        const cardEl = cardRefs.current[i];
        if (!cardEl) continue;

        // Modular wrap around center
        let dx = ((i * spacing + offsetRef.current) % totalWidth + totalWidth) % totalWidth;
        if (dx > halfTotal) dx -= totalWidth;

        const u = Math.max(-1.35, Math.min(1.35, dx / curveSpan));
        const absU = Math.abs(u);

        // Concave cylindrical curve:
        // Keep translateZ strictly > 0 so cards always stay in front of the Z=0 track plane for 3D hit-testing!
        // Center cards (u=0): smaller (0.84x) and upright (0deg)
        // Outer cards (|u|->1): taller (1.08x) and angled (±26deg)
        const rotY = -u * 26;
        const scale = 0.84 + 0.24 * Math.min(1, absU * absU);
        const translateZ = Math.min(1, absU * absU) * 80 + 4;
        const translateY = -Math.pow(Math.min(1.2, absU), 1.6) * (isMobile ? 5 : 9);

        // Center cards at (50%, 50%) using negative half-margins so inline transform never overrides centering
        cardEl.style.width = `${cardW}px`;
        cardEl.style.height = `${cardH}px`;
        cardEl.style.marginLeft = `${-(cardW / 2)}px`;
        cardEl.style.marginTop = `${-(cardH / 2)}px`;
        cardEl.style.transform = `translate3d(${dx.toFixed(2)}px, ${translateY.toFixed(2)}px, ${translateZ.toFixed(2)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        cardEl.style.zIndex = String(Math.round(100 - absU * 35));
        cardEl.style.opacity = absU > 1.25 ? '0' : '1';
        cardEl.style.pointerEvents = absU > 1.15 ? 'none' : 'auto';
      }
    };

    // Initial layout paint (even under reduced motion)
    applyCylindricalTransforms();

    const BASE_AUTO_SCROLL_PX_PER_SEC = -42; // continuous right-to-left motion

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isDraggingRef.current) {
        if (Math.abs(velocityRef.current) > 2) {
          offsetRef.current += velocityRef.current * dt;
          velocityRef.current *= Math.exp(-3.4 * dt);
        } else if (!reducedMotionRef.current) {
          velocityRef.current = 0;
          offsetRef.current += BASE_AUTO_SCROLL_PX_PER_SEC * dt;
        } else {
          velocityRef.current = 0;
        }
      }

      applyCylindricalTransforms();

      // Keep RAF active only while animating or momentum is decaying
      if (!reducedMotionRef.current || isDraggingRef.current || Math.abs(velocityRef.current) > 2) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    if (!reducedMotionRef.current) {
      rafId = requestAnimationFrame(tick);
    }

    // Store helper on container element for manual nudge / drag wakeup under reduced motion
    const container = containerRef.current as (HTMLDivElement & { __wakeCarousel?: () => void }) | null;
    if (container) {
      container.__wakeCarousel = () => {
        if (!rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(tick);
        }
      };
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [items, reducedMotion]);

  const wakeLoop = () => {
    const container = containerRef.current as (HTMLDivElement & { __wakeCarousel?: () => void }) | null;
    container?.__wakeCarousel?.();
  };

  const capturedRef = useRef<boolean>(false);
  const pressedRouteRef = useRef<string | null>(null);
  const lastNavigatedAtRef = useRef<number>(0);

  const navigateToCard = (route: string) => {
    const now = performance.now();
    if (now - lastNavigatedAtRef.current < 250) return;
    lastNavigatedAtRef.current = now;
    navigate(route);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDraggingRef.current = true;
    capturedRef.current = false;
    dragDistanceRef.current = 0;
    lastPointerXRef.current = e.clientX;
    lastMoveTimeRef.current = performance.now();
    velocityRef.current = 0;
    pointerIdRef.current = e.pointerId;

    // Remember which card was pressed so quick clicks/taps always navigate reliably
    const anchor = (e.target as HTMLElement | null)?.closest?.('a[data-route]') as HTMLAnchorElement | null;
    pressedRouteRef.current = anchor?.getAttribute('data-route') || null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const now = performance.now();
    const dx = e.clientX - lastPointerXRef.current;
    const dt = Math.max(0.004, (now - lastMoveTimeRef.current) / 1000);

    dragDistanceRef.current += Math.abs(dx);

    // Only capture pointer & switch to grabbing once user genuinely drags (> 10px),
    // preserving normal click/tap navigation on child card links.
    if (dragDistanceRef.current > 10 && !capturedRef.current) {
      capturedRef.current = true;
      if (trackRef.current) {
        trackRef.current.style.cursor = 'grabbing';
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in non-supporting environments
      }
      wakeLoop();
    }

    if (dragDistanceRef.current > 10) {
      offsetRef.current += dx;
      const instantVel = dx / dt;
      velocityRef.current = velocityRef.current * 0.45 + instantVel * 0.55;
    }

    lastPointerXRef.current = e.clientX;
    lastMoveTimeRef.current = now;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const wasDrag = dragDistanceRef.current > 10;
    const pressedRoute = pressedRouteRef.current;
    isDraggingRef.current = false;

    if (trackRef.current) {
      trackRef.current.style.cursor = 'grab';
    }
    if (capturedRef.current && pointerIdRef.current !== null) {
      try {
        e.currentTarget.releasePointerCapture(pointerIdRef.current);
      } catch {
        // Ignore
      }
    }
    capturedRef.current = false;
    pointerIdRef.current = null;
    pressedRouteRef.current = null;

    if (wasDrag) {
      // Clamp momentum so fast flicks feel crisp without flying wildly
      velocityRef.current = Math.max(-1800, Math.min(1800, velocityRef.current));
      wakeLoop();
    } else if (pressedRoute && e.type === 'pointerup') {
      // Navigate immediately on clean tap/click even if card shifted slightly
      navigateToCard(pressedRoute);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      velocityRef.current = 420;
      wakeLoop();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      velocityRef.current = -420;
      wakeLoop();
    }
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Zenvio FXO featured tools showcase"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="relative w-full h-[236px] sm:h-[290px] lg:h-[325px] overflow-hidden select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-2xl"
      style={{
        perspective: '1200px',
        perspectiveOrigin: '50% 50%',
      }}
    >
      {/* Subtle side edge fade matching page background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-24 z-[150] bg-gradient-to-r from-[#F8FAFC] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-24 z-[150] bg-gradient-to-l from-[#F8FAFC] to-transparent"
      />

      {/* Interactive Drag Track */}
      <div
        ref={trackRef}
        data-testid="curved-carousel-track"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="relative w-full h-full flex items-center justify-center"
        style={{
          cursor: 'grab',
          transformStyle: 'preserve-3d',
          touchAction: 'pan-y',
        }}
      >
        {items.map((item, idx) => (
          <a
            key={item.id}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            href={item.route}
            data-route={item.route}
            draggable={false}
            onClick={(e) => {
              e.preventDefault();
              if (dragDistanceRef.current > 10) return;
              navigateToCard(item.route);
            }}
            aria-label={`${item.title} — ${item.categoryLabel}`}
            className="absolute top-1/2 left-1/2 rounded-[18px] overflow-hidden border border-[#DBEAFE] bg-white transition-colors hover:border-[#2563EB] cursor-pointer"
            style={{
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
              willChange: 'transform',
              backfaceVisibility: 'hidden',
            }}
          >
            <CarouselCardMedia item={item} reducedMotion={reducedMotion} />
          </a>
        ))}
      </div>
    </div>
  );
}
