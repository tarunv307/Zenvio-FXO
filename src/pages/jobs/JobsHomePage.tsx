import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, ShieldCheck, Building2, Train, FileCheck,
  CreditCard, CheckCircle2, ChevronRight, ExternalLink,
  RefreshCw, AlertTriangle, Clock
} from 'lucide-react';
import { SEO } from '../../components/common/SEO';
import { JobCard } from '../../components/jobs/JobCard';
import {
  DEFAULT_OFFICIAL_SOURCES,
  JOB_CATEGORIES,
  fetchLiveGovtJobsState,
  getActiveGovtJobs,
  getAdmitCards,
  getExamResults,
  getExpiredGovtJobs,
  getJobsByCategory,
  getLatestJobs,
  searchGovtJobs,
} from '../../data/jobs';
import { GovtJob, OfficialJobSourceStatus } from '../../types/jobs';

export function JobsHomePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ job: GovtJob; score: number }[]>([]);
  const [activeJobs, setActiveJobs] = useState<GovtJob[]>(() => getActiveGovtJobs());
  const [sources, setSources] = useState<OfficialJobSourceStatus[]>(DEFAULT_OFFICIAL_SOURCES);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [syncing, setSyncing] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [dataMode, setDataMode] = useState<'live-verified' | 'partial-live' | 'unavailable'>('unavailable');
  const [expiredRemovedCount, setExpiredRemovedCount] = useState<number>(() => getExpiredGovtJobs().length);

  const runSync = useCallback(async (forceRefresh = false) => {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetchLiveGovtJobsState(forceRefresh);
      setActiveJobs(res.jobs);
      setSources(res.sources);
      setLastSyncedAt(res.lastSyncedAt);
      setDataMode(res.dataMode);
      setExpiredRemovedCount(res.expiredRemovedCount);
      if (res.error) setSyncError(res.error);
    } catch (err: any) {
      setSyncError(err?.message || 'Unable to sync official job portals right now.');
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    runSync(false);
  }, [runSync]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (q.trim().length >= 2) {
      setSearchResults(searchGovtJobs(q, activeJobs));
    } else {
      setSearchResults([]);
    }
  };

  const latestJobs = getLatestJobs(6, activeJobs);
  const tnJobs = getJobsByCategory('tamil-nadu', { activeOnly: true, jobs: activeJobs }).slice(0, 4);
  const railwayJobs = getJobsByCategory('railway', { activeOnly: true, jobs: activeJobs }).slice(0, 4);
  const sscJobs = getJobsByCategory('ssc', { activeOnly: true, jobs: activeJobs }).slice(0, 4);
  const admitCards = getAdmitCards(4, activeJobs);
  const examResults = getExamResults(4, activeJobs);

  const verifiedSourcesCount = sources.filter((s) => s.status === 'verified').length;
  const unavailableSourcesCount = sources.filter((s) => s.status === 'unavailable').length;

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Government Jobs Portal – Zenvio FXO',
    url: 'https://zenvio-fxo.vercel.app/jobs',
    description:
      'Verified directory of official Indian Government job portals (UPSC, SSC, TNPSC, RRB, SBI, AFCAT, MHA) with active deadlines, deduplication, and direct links.',
  };

  return (
    <div className="space-y-12 pb-16">
      <SEO
        title="Government Jobs & Notifications – Verified Official Portals | Zenvio FXO"
        description="Explore verified Indian Government job notifications from UPSC, SSC, TNPSC, RRB, SBI, AFCAT, and MHA with active deadlines, official links, and live source status."
        canonicalPath="/jobs"
        jsonLd={websiteSchema}
      />

      {/* Hero Header */}
      <section className="relative pt-8 pb-10 border-b border-[#E2E8F0] bg-gradient-to-b from-blue-50/60 to-transparent">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-100/80 border border-blue-200 text-[#1D4ED8] text-xs font-bold mb-4">
              <ShieldCheck className="size-4 text-[#2563EB]" />
              Official Sources: UPSC • SSC • TNPSC • RRB • SBI • AFCAT • MHA
            </div>

            <h1 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-tight">
              Government Jobs & Notifications
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
              Verified active recruitment notices, eligibility criteria, application deadlines, and direct links to official portals. Expired jobs are automatically filtered out and unavailable feeds are never faked.
            </p>

            {/* Quick Search */}
            <div className="mt-6 w-full max-w-lg relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#94A3B8]" />
              <input
                type="search"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search active jobs by title, department, or agency (e.g. UPSC, SBI, AFCAT)…"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-xs"
              />
            </div>

            {/* Live Sync Status Bar */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-semibold ${
                  dataMode === 'live-verified'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : dataMode === 'partial-live'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <Clock className="size-3.5" />
                {syncing
                  ? 'Checking official portals…'
                  : lastSyncedAt
                  ? `Last checked: ${new Date(lastSyncedAt).toLocaleString('en-IN')}`
                  : 'Sync pending'}
              </span>

              <span className="text-[#64748B]">
                Live sources: <strong>{verifiedSourcesCount}/{sources.length}</strong>
                {expiredRemovedCount > 0 && ` • ${expiredRemovedCount} expired removed`}
              </span>

              <button
                type="button"
                onClick={() => runSync(true)}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-[#2563EB] font-semibold hover:bg-blue-50 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`size-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Sync Official Sources
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Search Results Display */}
      {searchQuery.trim().length >= 2 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0F172A]">
              Active Search Results for "{searchQuery}" ({searchResults.length})
            </h2>
            <button
              onClick={() => setSearchQuery('')}
              className="text-xs text-[#2563EB] font-semibold hover:underline"
            >
              Clear Search
            </button>
          </div>

          {searchResults.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {searchResults.map(({ job }) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <div className="p-8 text-center bg-white rounded-2xl border border-[#E2E8F0]">
              <p className="text-sm text-[#64748B]">
                No active (non-expired) notifications found matching "{searchQuery}". Check the official source directory below.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Official Source Verification Directory (All 7 Required Sources) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Official Recruitment Portals & Sync Status</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Direct links to all 7 official government portals. Unavailable feeds are transparently labeled and never replaced with synthetic notices.
            </p>
          </div>
          {unavailableSourcesCount > 0 && !syncing && (
            <span className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-medium">
              {unavailableSourcesCount} source{unavailableSourcesCount > 1 ? 's' : ''} unreachable from server — use direct official links
            </span>
          )}
        </div>

        {syncError && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-600 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {sources.map((src) => (
            <div
              key={src.id}
              className="p-4 bg-white border border-[#E2E8F0] rounded-2xl flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-extrabold text-[#0F172A]">{src.shortName}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      src.status === 'verified'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : src.status === 'reachable-unparsed'
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {src.status === 'verified'
                      ? `Live (${src.verifiedCount})`
                      : src.status === 'reachable-unparsed'
                      ? 'Portal Online'
                      : 'Unavailable'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#334155] line-clamp-1">{src.name}</p>
                <p className="text-[11px] text-[#64748B] mt-1 leading-snug">{src.message}</p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <a
                  href={src.notificationsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                >
                  Official Notices <ExternalLink className="size-3" />
                </a>
                <a
                  href={src.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#475569] hover:text-[#0F172A]"
                >
                  Apply Portal →
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Category Navigation Cards */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-[#0F172A]">Explore by Category</h2>
          <p className="text-xs text-[#64748B] mt-0.5">Quick access to departmental and sector recruitment notifications.</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3">
          {JOB_CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              to={cat.path}
              className="flex items-center gap-3 p-3.5 bg-white border border-[#E2E8F0] rounded-xl hover:border-blue-300 hover:shadow-xs transition-all group"
            >
              <div className={`size-10 rounded-lg ${cat.bgColor} flex items-center justify-center shrink-0`}>
                <Building2 className="size-5" style={{ color: cat.color }} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors truncate">
                  {cat.title}
                </h3>
                <p className="text-[11px] text-[#64748B] truncate">View active & archived</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Active Government Jobs */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-baseline justify-between mb-5">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Active Government Notifications</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Only non-expired openings with verified official URLs are shown here.
            </p>
          </div>
          <Link
            to="/jobs/central-government"
            className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1"
          >
            Browse Categories <ChevronRight className="size-3.5" />
          </Link>
        </div>

        {latestJobs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {latestJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <div className="p-8 bg-white rounded-2xl border border-[#E2E8F0] text-center space-y-2">
            <p className="text-sm font-semibold text-[#0F172A]">
              No active recruitment feeds currently parsed from remote portals.
            </p>
            <p className="text-xs text-[#64748B]">
              {expiredRemovedCount > 0
                ? `${expiredRemovedCount} expired notices were automatically excluded from active listings. `
                : ''}
              Use the verified official portal links above to inspect the latest notices directly.
            </p>
          </div>
        )}
      </section>

      {/* Tamil Nadu Active Jobs (shown only when active listings exist) */}
      {tnJobs.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-baseline justify-between mb-5">
            <div>
              <h2 className="text-xl font-bold text-[#0F172A]">Tamil Nadu Government Jobs</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Active TNPSC & Tamil Nadu state opportunities.</p>
            </div>
            <Link
              to="/jobs/tamil-nadu"
              className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1"
            >
              View TN Jobs <ChevronRight className="size-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {tnJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </section>
      )}

      {/* Railway & SSC Active Sections */}
      {(railwayJobs.length > 0 || sscJobs.length > 0) && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {railwayJobs.length > 0 && (
              <div>
                <div className="flex items-baseline justify-between mb-4">
                  <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                    <Train className="size-4 text-[#059669]" /> Railway Recruitment (RRB)
                  </h2>
                  <Link to="/jobs/railway" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    View all
                  </Link>
                </div>
                <div className="space-y-4">
                  {railwayJobs.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
              </div>
            )}

            {sscJobs.length > 0 && (
              <div>
                <div className="flex items-baseline justify-between mb-4">
                  <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                    <FileCheck className="size-4 text-[#7C3AED]" /> Staff Selection Commission (SSC)
                  </h2>
                  <Link to="/jobs/ssc" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    View all
                  </Link>
                </div>
                <div className="space-y-4">
                  {sscJobs.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Admit Cards & Exam Results Cards */}
      {(admitCards.length > 0 || examResults.length > 0) && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {admitCards.length > 0 && (
              <div className="p-6 bg-slate-50/70 rounded-2xl border border-[#E2E8F0]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                    <CreditCard className="size-4 text-[#4F46E5]" />
                    Admit Cards
                  </h3>
                  <Link to="/jobs/admit-cards" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    View all
                  </Link>
                </div>
                <div className="space-y-3">
                  {admitCards.map((job) => (
                    <div key={job.id} className="p-4 bg-white rounded-xl border border-[#E2E8F0]">
                      <span className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider">
                        {job.shortOrg}
                      </span>
                      <h4 className="text-sm font-bold text-[#0F172A] mt-1">{job.title}</h4>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-[#64748B]">
                          {job.importantDates.examDate ? `Exam: ${job.importantDates.examDate}` : 'Check portal'}
                        </span>
                        <Link to={`/jobs/${job.slug}`} className="text-[#2563EB] font-semibold hover:underline">
                          View Notice →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {examResults.length > 0 && (
              <div className="p-6 bg-slate-50/70 rounded-2xl border border-[#E2E8F0]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-[#EA580C]" />
                    Exam Results & Cut-Offs
                  </h3>
                  <Link to="/jobs/results" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    View all
                  </Link>
                </div>
                <div className="space-y-3">
                  {examResults.map((job) => (
                    <div key={job.id} className="p-4 bg-white rounded-xl border border-[#E2E8F0]">
                      <span className="text-[10px] font-bold text-[#EA580C] uppercase tracking-wider">
                        {job.shortOrg}
                      </span>
                      <h4 className="text-sm font-bold text-[#0F172A] mt-1">{job.title}</h4>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-[#64748B]">Checked: {job.lastVerifiedDate}</span>
                        <Link to={`/jobs/${job.slug}`} className="text-[#2563EB] font-semibold hover:underline">
                          View Merit List →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Editorial Disclaimer */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="p-4 rounded-xl bg-slate-100/80 border border-[#E2E8F0] text-xs text-[#64748B] flex items-start gap-3">
          <ShieldCheck className="size-4 text-[#2563EB] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Authoritative Source Commitment:</strong> Recruitment links point strictly to official government portals (upsc.gov.in, ssc.gov.in, tnpsc.gov.in, rrbcdg.gov.in, sbi.co.in, afcat.cdac.in, mha.gov.in). Expired notifications are excluded from active listings, and unreachable live feeds are marked unavailable rather than replaced with fabricated notices.
          </p>
        </div>
      </section>
    </div>
  );
}
