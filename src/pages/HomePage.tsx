import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Image as ImageIcon, FileText, Code2,
  ChevronRight, Zap, Lock, Download,
  Sparkles, Scissors, Maximize2, ShieldCheck,
  Presentation, Table, RefreshCw, Clock, ExternalLink
} from 'lucide-react';
import { TOOLS, getOrderedCategories, getFeaturedTools, getToolsByCategory } from '../data/tools';
import { ToolCard, CategoryCard } from '../components/ui/Cards';
import { SearchBar } from '../components/layout/Header';
import { SEO } from '../components/common/SEO';
import { JobCard } from '../components/jobs/JobCard';
import { CurvedVideoCarousel } from '../components/home/CurvedVideoCarousel';
import { HandDrawnAnnotations } from '../components/home/HandDrawnAnnotations';
import {
  DEFAULT_OFFICIAL_SOURCES,
  fetchLiveGovtJobsState,
  getActiveGovtJobs,
  getLatestJobs,
  getJobsByCategory,
  getAdmitCards,
  getExamResults
} from '../data/jobs';
import type { GovtJob, OfficialJobSourceStatus } from '../types/jobs';

// ─── Stats derived from actual data ──────────────────────────────────────────
const LIVE_TOOLS = TOOLS.filter((t) => t.status === 'live').length;

// ─── Hero Section ─────────────────────────────────────────────────────────────

function HeroSection() {
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const subtextRef = useRef<HTMLParagraphElement | null>(null);
  const carouselWrapRef = useRef<HTMLDivElement | null>(null);
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const hasAnimatedRef = useRef(false);

  // One-time Reelmark-inspired entrance choreography via Web Animations API
  useEffect(() => {
    if (hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) return;

    const runAnim = (
      el: HTMLElement | null,
      keyframes: Keyframe[],
      duration: number,
      delay: number
    ) => {
      if (!el || typeof el.animate !== 'function') return;
      el.animate(keyframes, {
        duration,
        delay,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      });
    };

    // 2. Badge pops in
    runAnim(
      badgeRef.current,
      [
        { opacity: 0, transform: 'scale(0.9) translateY(8px)' },
        { opacity: 1, transform: 'scale(1) translateY(0)' },
      ],
      380,
      90
    );

    // 3. Headline rises out of blur
    runAnim(
      headlineRef.current,
      [
        { opacity: 0, transform: 'translateY(18px)', filter: 'blur(8px)' },
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' },
      ],
      540,
      160
    );

    // 4. Supporting text fades in
    runAnim(
      subtextRef.current,
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      440,
      260
    );

    // 5. Carousel rises into view
    runAnim(
      carouselWrapRef.current,
      [
        { opacity: 0, transform: 'translateY(22px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      580,
      340
    );

    // 6. CTA scales in
    runAnim(
      ctaRef.current,
      [
        { opacity: 0, transform: 'scale(0.95) translateY(10px)' },
        { opacity: 1, transform: 'scale(1) translateY(0)' },
      ],
      440,
      440
    );
  }, []);

  return (
    <section className="relative pt-7 sm:pt-10 pb-10 sm:pb-12 overflow-x-clip">
      {/* Subtle Zenvio blue radial glow */}
      <div className="absolute inset-0 -z-10 pointer-events-none" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[920px] h-[520px] bg-gradient-to-b from-[#EFF6FF] via-[#DBEAFE]/30 to-transparent rounded-full blur-3xl" />
      </div>

      {/* Centered Copy Header */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
        {/* Hero Badge */}
        <div
          ref={badgeRef}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold mb-4 shadow-xs"
        >
          <span className="size-1.5 rounded-full bg-[#2563EB] animate-pulse" aria-hidden="true" />
          Your All-in-One Digital Toolkit • {LIVE_TOOLS} Free Tools
        </div>

        {/* Display Headline (Inter Tight, 38-56px on mobile, large bold desktop) */}
        <h1
          ref={headlineRef}
          className="font-display text-[42px] sm:text-6xl lg:text-[68px] font-black text-[#0F172A] tracking-tight leading-[1.04]"
        >
          Every Tool.
          <br />
          <span className="text-[#2563EB]">One Platform.</span>
        </h1>

        {/* Supporting Text (above carousel) */}
        <p
          ref={subtextRef}
          className="mt-3 sm:mt-4 text-base sm:text-lg text-[#475569] max-w-2xl mx-auto leading-relaxed"
        >
          Powerful tools for PDFs, images, AI, documents, and more. Everything you need, all in one place.
        </p>
      </div>

      {/* Curved Cylindrical Carousel + Hand-Drawn Zenvio Blue Annotations */}
      <div
        ref={carouselWrapRef}
        className="relative max-w-7xl mx-auto mt-5 sm:mt-6 px-2 sm:px-6"
      >
        <HandDrawnAnnotations />
        <CurvedVideoCarousel />
      </div>

      {/* Primary CTA + Quick Search + Trust Signals (below carousel) */}
      <div
        ref={ctaRef}
        className="max-w-3xl mx-auto px-4 sm:px-6 mt-5 sm:mt-7 text-center"
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/tools"
            className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#2563EB] text-white font-semibold rounded-xl hover:bg-[#1D4ED8] active:bg-[#1D4ED8] transition-colors shadow-brand text-sm sm:text-base"
          >
            Explore All Tools <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <a
            href="#categories"
            className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#E2E8F0] bg-white text-[#475569] font-semibold rounded-xl hover:border-slate-300 hover:text-[#0F172A] hover:bg-slate-50 transition-colors text-sm sm:text-base"
          >
            Browse Categories
          </a>
        </div>

        {/* Preserved Quick Search */}
        <div className="mt-6 max-w-lg mx-auto text-left">
          <SearchBar placeholder="Search tools — try 'compress', 'PDF', 'QR code'…" className="text-base" />
        </div>

        {/* Trust signals */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-[#64748B]">
          <span className="flex items-center gap-1.5">
            <Lock className="size-4 text-[#2563EB]" aria-hidden="true" />
            Files never uploaded
          </span>
          <span className="flex items-center gap-1.5">
            <Zap className="size-4 text-[#2563EB]" aria-hidden="true" />
            Instant processing
          </span>
          <span className="flex items-center gap-1.5">
            <Download className="size-4 text-[#2563EB]" aria-hidden="true" />
            No watermarks
          </span>
        </div>
      </div>
    </section>
  );
}

// ─── How It Works ──────────────────────────────────────────────────────────────

function HowItWorks() {
  const steps = [
    {
      number: '01',
      icon: ImageIcon,
      title: 'Choose a Tool',
      description: 'Browse by category or search to find the exact tool you need from our growing library.',
    },
    {
      number: '02',
      icon: FileText,
      title: 'Upload or Enter Input',
      description: 'Drag and drop files or type your content. Files are processed entirely in your browser.',
    },
    {
      number: '03',
      icon: Download,
      title: 'Download Your Result',
      description: 'Preview the output, then download your processed file or copy the result with one click.',
    },
  ];

  return (
    <section className="py-16 border-t border-[#E2E8F0]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-[#0F172A]">How it works</h2>
          <p className="mt-2 text-sm text-[#475569]">Three steps to get things done.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step) => (
            <div key={step.number} className="relative flex flex-col items-center text-center p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-card">
              <span className="absolute top-4 right-4 text-5xl font-black text-slate-100 select-none" aria-hidden="true">
                {step.number}
              </span>
              <div className="flex size-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] border border-blue-100 mb-4">
                <step.icon className="size-6" aria-hidden="true" />
              </div>
              <h3 className="font-bold text-[#0F172A] mb-2">{step.title}</h3>
              <p className="text-sm text-[#475569] leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Document Studio Section ─────────────────────────────────────────────────

function DocumentStudioSection() {
  const tools = [
    {
      title: 'PDF to PowerPoint',
      slug: 'pdf-to-pptx',
      description: 'Convert Canva & AI PDF slides into editable PowerPoint (.pptx) decks.',
      icon: Presentation,
      tag: 'Preserve Layout & OCR',
    },
    {
      title: 'PDF to Word',
      slug: 'pdf-to-docx',
      description: 'Reconstruct headings, body text, and tables in Microsoft Word format.',
      icon: FileText,
      tag: 'Editable DOCX',
    },
    {
      title: 'Word to PDF',
      slug: 'word-to-pdf',
      description: 'Convert DOCX documents to standard vector PDFs with clean typography.',
      icon: FileText,
      tag: 'Print Ready',
    },
    {
      title: 'PDF to Excel',
      slug: 'pdf-to-excel',
      description: 'Extract tables, financial figures, and numerical rows into spreadsheets.',
      icon: Table,
      tag: 'Table Extraction',
    },
  ];

  return (
    <section className="py-12 border-t border-[#E2E8F0] bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100/70 text-[#1D4ED8] text-xs font-bold mb-2">
              <Sparkles className="size-3.5 text-[#2563EB]" /> Premium Feature
            </div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Document Studio</h2>
            <p className="mt-1 text-sm text-[#475569]">
              High-fidelity document conversion hub. Built for Canva, AI presentations, and office workflows.
            </p>
          </div>
          <Link
            to="/document-studio"
            className="flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors self-start sm:self-auto"
          >
            Open Document Studio Hub <ChevronRight className="size-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tools.map((tool) => (
            <Link
              key={tool.slug}
              to={`/tools/${tool.slug}`}
              className="p-5 rounded-2xl bg-slate-50/60 border border-[#E2E8F0] hover:border-blue-300 hover:bg-white hover:shadow-card-hover transition-all duration-200 group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="size-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#2563EB] group-hover:scale-110 transition-transform">
                    <tool.icon className="size-5" />
                  </div>
                  <span className="text-[10px] font-bold text-[#2563EB] bg-blue-50 border border-blue-100/80 px-2 py-0.5 rounded-full">
                    {tool.tag}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                  {tool.title}
                </h3>
                <p className="mt-1 text-xs text-[#64748B] line-clamp-2">
                  {tool.description}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
                Convert now <ArrowRight className="size-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── AI Image Tools Section ───────────────────────────────────────────────────

function AIImageToolsSection() {
  const tools = [
    {
      title: 'Background Remover',
      slug: 'background-remover',
      description: 'Automatically remove image background with AI precision and export transparent PNGs.',
      icon: Sparkles,
      tag: 'Transparent PNG',
    },
    {
      title: 'Image Enhancer',
      slug: 'image-enhancer',
      description: 'Improve image clarity, recover blurred textures, and enhance contrast automatically.',
      icon: Sparkles,
      tag: 'HD Clarity',
    },
    {
      title: 'Image Cutout',
      slug: 'image-cutout',
      description: 'Isolate subjects and people from photos to create clean transparent cutout assets.',
      icon: Scissors,
      tag: 'Subject Isolation',
    },
    {
      title: 'Image Upscaler',
      slug: 'image-upscaler',
      description: 'Increase image resolution with 2x and 4x super-resolution detail enhancement.',
      icon: Maximize2,
      tag: '2x & 4x Scale',
    },
  ];

  return (
    <section className="py-12 border-t border-[#E2E8F0] bg-gradient-to-b from-blue-50/30 to-transparent">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100/70 text-[#1D4ED8] text-xs font-bold mb-2">
              <Sparkles className="size-3.5 text-[#2563EB]" /> Next-Gen Utilities
            </div>
            <h2 className="text-2xl font-bold text-[#0F172A]">AI Image Tools</h2>
            <p className="mt-1 text-sm text-[#475569]">
              Enhance, edit, and transform your images with powerful image utilities.
            </p>
          </div>
          <Link
            to="/category/imagekit"
            className="flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors self-start sm:self-auto"
          >
            All Image Tools <ChevronRight className="size-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tools.map((tool) => (
            <Link
              key={tool.slug}
              to={`/tools/${tool.slug}`}
              className="p-5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-blue-300 hover:shadow-card-hover transition-all duration-200 group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="size-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#2563EB] group-hover:scale-110 transition-transform">
                    <tool.icon className="size-5" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] border border-blue-100">
                    {tool.tag}
                  </span>
                </div>
                <h3 className="font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors text-base mb-1.5">
                  {tool.title}
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed">
                  {tool.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-semibold text-[#2563EB] group-hover:text-[#1D4ED8]">
                Open Tool <ChevronRight className="size-3.5 ml-1 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Government Jobs Section ───────────────────────────────────────────────────

function GovernmentJobsSection() {
  const [tab, setTab] = useState<'latest' | 'tamil-nadu' | 'central' | 'railway' | 'admit-cards' | 'results'>('latest');
  const [activeJobs, setActiveJobs] = useState<GovtJob[]>(() => getActiveGovtJobs());
  const [sources, setSources] = useState<OfficialJobSourceStatus[]>(DEFAULT_OFFICIAL_SOURCES);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [syncing, setSyncing] = useState<boolean>(true);

  const syncJobs = useCallback(async (force = false) => {
    setSyncing(true);
    try {
      const res = await fetchLiveGovtJobsState(force);
      setActiveJobs(res.jobs);
      setSources(res.sources);
      setLastSyncedAt(res.lastSyncedAt);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    syncJobs(false);
  }, [syncJobs]);

  const jobsByTab = {
    latest: getLatestJobs(4, activeJobs),
    'tamil-nadu': getJobsByCategory('tamil-nadu', { activeOnly: true, jobs: activeJobs }).slice(0, 4),
    central: getJobsByCategory('central-government', { activeOnly: true, jobs: activeJobs }).slice(0, 4),
    railway: getJobsByCategory('railway', { activeOnly: true, jobs: activeJobs }).slice(0, 4),
    'admit-cards': getAdmitCards(4, activeJobs),
    results: getExamResults(4, activeJobs),
  };

  const currentJobs = jobsByTab[tab] || [];
  const verifiedCount = sources.filter((s) => s.status === 'verified').length;

  return (
    <section className="py-12 border-t border-[#E2E8F0] bg-slate-50/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-bold mb-2">
              <ShieldCheck className="size-3.5 text-emerald-600" /> Official Portals • UPSC, SSC, TNPSC, RRB, SBI, AFCAT, MHA
            </div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Government Jobs & Notifications</h2>
            <p className="mt-1 text-sm text-[#475569]">
              Active recruitment updates with expired deadlines automatically removed and direct official portal links.
            </p>
          </div>
          <Link
            to="/jobs"
            className="flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors self-start sm:self-auto"
          >
            View All Jobs & Source Status <ChevronRight className="size-4" />
          </Link>
        </div>

        {/* Real-time Sync Timestamp & Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5 text-xs text-[#64748B]">
          <div className="flex items-center gap-2">
            <Clock className="size-3.5 text-[#2563EB]" />
            <span>
              {syncing
                ? 'Syncing official government portals…'
                : lastSyncedAt
                ? `Last checked: ${new Date(lastSyncedAt).toLocaleString('en-IN')} • ${verifiedCount}/${sources.length} live feeds verified`
                : 'Ready to sync official portals'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => syncJobs(true)}
            disabled={syncing}
            className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline disabled:opacity-50"
          >
            <RefreshCw className={`size-3 ${syncing ? 'animate-spin' : ''}`} /> Refresh Live Status
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 text-xs scrollbar-none">
          {[
            { id: 'latest', label: 'Active Jobs' },
            { id: 'tamil-nadu', label: 'Tamil Nadu (TNPSC)' },
            { id: 'central', label: 'Central Govt (MHA)' },
            { id: 'railway', label: 'Railway (RRB)' },
            { id: 'admit-cards', label: 'Admit Cards' },
            { id: 'results', label: 'Results' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as any)}
              className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition-all ${
                tab === item.id
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Active Job Cards or Honest Official Links Fallback */}
        {currentJobs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <div className="p-6 bg-white rounded-2xl border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#0F172A]">
                No active (non-expired) notices in this tab right now
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                Expired notifications are removed automatically. Check the verified official portals directly for upcoming cycles.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {sources.slice(0, 4).map((src) => (
                <a
                  key={src.id}
                  href={src.notificationsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-blue-50 text-[#2563EB] border border-[#E2E8F0] rounded-lg"
                >
                  {src.shortName} <ExternalLink className="size-3" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ─── Featured Tools ────────────────────────────────────────────────────────────

function FeaturedTools() {
  const featured = getFeaturedTools().slice(0, 9);

  return (
    <section className="py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-baseline justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Popular Tools</h2>
            <p className="mt-1 text-sm text-[#475569]">The most-used utilities in Zenvio FXO.</p>
          </div>
          <Link
            to="/tools"
            className="flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
          >
            All {LIVE_TOOLS} tools <ChevronRight className="size-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {featured.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Categories Grid ───────────────────────────────────────────────────────────

function CategoriesGrid() {
  const orderedCategories = getOrderedCategories();
  return (
    <section id="categories" className="py-12 bg-slate-50/50 border-y border-[#E2E8F0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-xl font-bold text-[#0F172A]">Browse by Category</h2>
          <p className="mt-1.5 text-sm text-[#475569] max-w-lg">
            Curated tool collections in stable category order — find what you need without hunting.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {orderedCategories.map((cat) => (
            <CategoryCard
              key={cat.id}
              categoryId={cat.id}
              toolCount={getToolsByCategory(cat.id).filter((t) => t.status === 'live').length}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Privacy Section ───────────────────────────────────────────────────────────

function PrivacySection() {
  const points = [
    {
      icon: Lock,
      title: 'Files Stay in Your Browser',
      description: 'Image compression, PDF merging, and document processing all happen locally using browser APIs. Your files are never transmitted to any server.',
    },
    {
      icon: ShieldCheck,
      title: 'No Account Required',
      description: 'Most tools work without signing up. An optional account lets you save preferences and favourite tools — but it\'s never mandatory.',
    },
    {
      icon: Code2,
      title: 'Open Processing',
      description: 'All processing logic runs in the browser using well-known libraries. No hidden server-side operations for file-based tools.',
    },
  ];

  return (
    <section className="py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-[#0F172A]">Your Privacy Comes First</h2>
          <p className="mt-2 text-sm text-[#475569] max-w-xl mx-auto">
            We built Zenvio FXO with a privacy-by-default approach. Here's what that means in practice.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {points.map((point) => (
            <div key={point.title} className="p-6 rounded-2xl border border-[#E2E8F0] bg-white shadow-card">
              <div className="flex size-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB] border border-blue-100 mb-4">
                <point.icon className="size-5" aria-hidden="true" />
              </div>
              <h3 className="font-semibold text-[#0F172A] mb-2">{point.title}</h3>
              <p className="text-sm text-[#475569] leading-relaxed">{point.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── FAQ Section ──────────────────────────────────────────────────────────────

function FAQSection() {
  const faqs = [
    {
      q: 'Are all tools free to use?',
      a: 'Yes. All tools in Zenvio FXO are free. We do not charge for any tool, and we do not show intrusive ads.',
    },
    {
      q: 'Do I need to create an account?',
      a: 'No account is required for any tool. An optional account lets you save favourite tools and preferences.',
    },
    {
      q: 'Are my files safe? Do you store them?',
      a: 'File-processing tools (image compressor, PDF merger, etc.) run entirely in your browser. Your files are not uploaded to any server and are not stored anywhere.',
    },
    {
      q: 'What file size limits apply?',
      a: 'Limits vary by tool, but most image tools support files up to 50 MB and PDF tools up to 100 MB. Each tool page states its specific limits.',
    },
    {
      q: 'What formats are supported?',
      a: 'Supported formats depend on the tool. Image tools generally support JPG, PNG, WebP, and GIF. PDF tools support standard PDF files. Each tool lists its supported formats.',
    },
    {
      q: 'Can I use Zenvio FXO on mobile?',
      a: 'Yes. The website is fully responsive and works on phones and tablets. Some tools that use drag-and-drop also support file selection via the browse button.',
    },
  ];

  return (
    <section className="py-16 bg-slate-50/50 border-t border-[#E2E8F0]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-[#0F172A]">Frequently Asked Questions</h2>
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {faqs.map((faq) => (
            <div key={faq.q} className="py-5">
              <h3 className="font-semibold text-[#0F172A] mb-2">{faq.q}</h3>
              <p className="text-sm text-[#475569] leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link
            to="/faq"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
          >
            View all FAQs <ChevronRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ─── Home Page ────────────────────────────────────────────────────────────────

export function HomePage() {
  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Zenvio FXO',
    alternateName: ['Zenvio', 'ZenvioFXO'],
    url: 'https://zenvio-fxo.vercel.app/',
    description: 'Discover Zenvio FXO, an online platform for useful digital tools, including QR code generation, text utilities, and productivity tools. Explore the available tools in one place.',
    potentialAction: {
      '@type': 'SearchAction',
      target: 'https://zenvio-fxo.vercel.app/tools?q={search_term_string}',
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <>
      <SEO
        title="Zenvio FXO – Free Online Tools for Everyday Tasks"
        description="Discover Zenvio FXO, an online platform for useful digital tools, including QR code generation, text utilities, and productivity tools. Explore the available tools in one place."
        canonicalPath="/"
        jsonLd={websiteSchema}
      />
      <HeroSection />
      <DocumentStudioSection />
      <AIImageToolsSection />
      <GovernmentJobsSection />
      <FeaturedTools />
      <CategoriesGrid />
      <HowItWorks />
      <PrivacySection />
      <FAQSection />
    </>
  );
}
