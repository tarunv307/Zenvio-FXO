import React, { useState, useEffect } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import {
  ChevronRight, ArrowLeft, Filter, Building2,
  ShieldCheck, AlertCircle, ExternalLink, Clock
} from 'lucide-react';
import { SEO } from '../../components/common/SEO';
import { JobCard } from '../../components/jobs/JobCard';
import {
  DEFAULT_OFFICIAL_SOURCES,
  JOB_CATEGORIES,
  fetchLiveGovtJobsState,
  getJobsByCategory,
} from '../../data/jobs';
import { GovtJob, JobCategory, JobStatus, OfficialJobSourceStatus } from '../../types/jobs';
import { computeJobStatus } from '../../data/jobs/helpers';

interface JobCategoryPageProps {
  categoryOverride?: JobCategory;
}

export function JobCategoryPage({ categoryOverride }: JobCategoryPageProps) {
  const { categoryId } = useParams<{ categoryId: string }>();
  const activeCategoryId = (categoryOverride || categoryId || '') as JobCategory;

  const categoryMeta = JOB_CATEGORIES.find((c) => c.id === activeCategoryId);

  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | JobStatus>('ACTIVE');
  const [liveJobs, setLiveJobs] = useState<GovtJob[] | null>(null);
  const [matchingSource, setMatchingSource] = useState<OfficialJobSourceStatus | undefined>(() =>
    DEFAULT_OFFICIAL_SOURCES.find((s) => s.category === activeCategoryId)
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  useEffect(() => {
    let active = true;
    fetchLiveGovtJobsState(false).then((res) => {
      if (!active) return;
      setLiveJobs(res.jobs);
      setLastSyncedAt(res.lastSyncedAt);
      const src = res.sources.find((s) => s.category === activeCategoryId);
      if (src) setMatchingSource(src);
    });
    return () => {
      active = false;
    };
  }, [activeCategoryId]);

  if (!categoryMeta) {
    return <Navigate to="/jobs" replace />;
  }

  const allCategoryJobs = getJobsByCategory(activeCategoryId, {
    jobs: liveJobs || undefined,
  });

  const filteredJobs = allCategoryJobs.filter((job) => {
    const s = computeJobStatus(job.startDate, job.lastDate);
    if (statusFilter === 'ACTIVE') return s !== 'CLOSED';
    return s === statusFilter;
  });

  const expiredCount = allCategoryJobs.filter(
    (j) => computeJobStatus(j.startDate, j.lastDate) === 'CLOSED'
  ).length;

  const categorySchema = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${categoryMeta.title} – Zenvio FXO`,
      description: categoryMeta.description,
      url: `https://zenvio-fxo.vercel.app${categoryMeta.path}`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: 'https://zenvio-fxo.vercel.app/',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Government Jobs',
          item: 'https://zenvio-fxo.vercel.app/jobs',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: categoryMeta.title,
          item: `https://zenvio-fxo.vercel.app${categoryMeta.path}`,
        },
      ],
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <SEO
        title={`${categoryMeta.title} – Latest Verified Notifications | Zenvio FXO`}
        description={categoryMeta.description}
        canonicalPath={categoryMeta.path}
        jsonLd={categorySchema}
      />

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#64748B]">
        <Link to="/" className="hover:text-[#0F172A] transition-colors">
          Home
        </Link>
        <ChevronRight className="size-3.5" />
        <Link to="/jobs" className="hover:text-[#0F172A] transition-colors">
          Government Jobs
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="font-semibold text-[#0F172A]">{categoryMeta.shortTitle}</span>
      </nav>

      {/* Category Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-white border border-[#E2E8F0] rounded-2xl shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-[#2563EB] text-xs font-semibold mb-2">
            <Building2 className="size-3.5" />
            Official Recruitment Stream
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight">
            {categoryMeta.title}
          </h1>
          <p className="mt-2 text-sm text-[#475569] max-w-2xl leading-relaxed">
            {categoryMeta.description}
          </p>
          {lastSyncedAt && (
            <p className="mt-2 text-[11px] text-[#64748B] flex items-center gap-1.5">
              <Clock className="size-3.5 text-[#2563EB]" />
              Last checked: {new Date(lastSyncedAt).toLocaleString('en-IN')}
              {expiredCount > 0 && ` • ${expiredCount} expired archived`}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {matchingSource && (
            <a
              href={matchingSource.notificationsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold transition-colors"
            >
              Official {matchingSource.shortName} Portal <ExternalLink className="size-3.5" />
            </a>
          )}
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E2E8F0] bg-slate-50 hover:bg-slate-100 rounded-xl text-xs font-semibold text-[#475569] transition-colors"
          >
            <ArrowLeft className="size-3.5" /> All Jobs Hub
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
          <span className="text-[#64748B] font-semibold pr-2 flex items-center gap-1">
            <Filter className="size-3.5" /> Filter:
          </span>
          {(
            [
              { id: 'ACTIVE', label: 'Active Only' },
              { id: 'APPLY NOW', label: 'Apply Now' },
              { id: 'NEW', label: 'New' },
              { id: 'CLOSING SOON', label: 'Closing Soon' },
              { id: 'CLOSED', label: `Expired Archive (${expiredCount})` },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                statusFilter === st.id
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <span className="text-xs font-semibold text-[#64748B]">
          Showing {filteredJobs.length} {filteredJobs.length === 1 ? 'Notification' : 'Notifications'}
        </span>
      </div>

      {/* Job Cards Grid */}
      {filteredJobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredJobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      ) : (
        <div className="py-14 px-6 text-center bg-white rounded-2xl border border-[#E2E8F0] space-y-3">
          <AlertCircle className="size-8 text-[#94A3B8] mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A]">
            No {statusFilter === 'ACTIVE' ? 'Active' : statusFilter} Notifications Found
          </h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
            {matchingSource
              ? `${matchingSource.message} Expired notices are automatically excluded from active listings.`
              : 'There are currently no active notifications matching this filter. Expired jobs are automatically excluded.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {matchingSource && (
              <a
                href={matchingSource.notificationsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg hover:bg-[#1D4ED8] transition-colors"
              >
                Check Official {matchingSource.shortName} Website <ExternalLink className="size-3.5" />
              </a>
            )}
            {statusFilter !== 'ACTIVE' && (
              <button
                onClick={() => setStatusFilter('ACTIVE')}
                className="px-4 py-2 bg-blue-50 text-[#2563EB] text-xs font-semibold rounded-lg hover:bg-blue-100 transition-colors"
              >
                Show Active Filter
              </button>
            )}
          </div>
        </div>
      )}

      {/* Verification Notice */}
      <div className="p-4 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs text-[#64748B] flex items-start gap-2.5">
        <ShieldCheck className="size-4 text-[#2563EB] shrink-0 mt-0.5" />
        <p>
          Zenvio FXO never generates synthetic deadlines or fake job listings. Always verify full eligibility criteria on the official commission portal before applying.
        </p>
      </div>
    </div>
  );
}
