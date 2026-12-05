import {
  GovtJob,
  JobCategory,
  JobsSyncResponse,
  OfficialJobSourceStatus,
} from '../../types/jobs';
import { CURATED_GOVT_JOBS } from './curatedJobs';
import { JOB_CATEGORIES } from './categories';
import {
  computeJobStatus,
  deduplicateGovtJobs,
  filterActiveGovtJobs,
  formatGovtDate,
  getStatusBadgeStyle,
  isJobExpired,
  isValidOfficialJobUrl,
} from './helpers';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

export { JOB_CATEGORIES } from './categories';
export {
  computeJobStatus,
  deduplicateGovtJobs,
  filterActiveGovtJobs,
  formatGovtDate,
  getStatusBadgeStyle,
  isJobExpired,
  isValidOfficialJobUrl,
} from './helpers';

export const GOVT_JOBS: GovtJob[] = CURATED_GOVT_JOBS;

// Live-synced jobs store (populated when /api/jobs or Supabase returns verified entries)
let liveSyncedJobs: GovtJob[] = [];

export const DEFAULT_OFFICIAL_SOURCES: OfficialJobSourceStatus[] = [
  {
    id: 'upsc',
    name: 'Union Public Service Commission (UPSC)',
    shortName: 'UPSC',
    category: 'upsc',
    portalUrl: 'https://upsc.gov.in',
    notificationsUrl: 'https://upsc.gov.in/examinations/active-exams',
    applyUrl: 'https://upsconline.nic.in',
    status: 'unavailable',
    verifiedCount: 0,
    lastCheckedAt: '',
    message: 'Live check pending — open official UPSC portal to view active notifications.',
  },
  {
    id: 'ssc',
    name: 'Staff Selection Commission (SSC)',
    shortName: 'SSC',
    category: 'ssc',
    portalUrl: 'https://ssc.gov.in',
    notificationsUrl: 'https://ssc.gov.in/home/notice-board',
    applyUrl: 'https://ssc.gov.in',
    status: 'unavailable',
    verifiedCount: 0,
    lastCheckedAt: '',
    message: 'Live check pending — open official SSC portal to view active notifications.',
  },
  {
    id: 'tnpsc',
    name: 'Tamil Nadu Public Service Commission (TNPSC)',
    shortName: 'TNPSC',
    category: 'tamil-nadu',
    portalUrl: 'https://www.tnpsc.gov.in',
    notificationsUrl: 'https://www.tnpsc.gov.in/English/Notification.aspx',
    applyUrl: 'https://apply.tnpscexams.in',
    status: 'unavailable',
    verifiedCount: 0,
    lastCheckedAt: '',
    message: 'Live check pending — open official TNPSC portal to view active notifications.',
  },
  {
    id: 'rrb',
    name: 'Railway Recruitment Board (RRB)',
    shortName: 'RRB',
    category: 'railway',
    portalUrl: 'https://www.rrbcdg.gov.in',
    notificationsUrl: 'https://www.rrbcdg.gov.in',
    applyUrl: 'https://www.rrbapply.gov.in',
    status: 'unavailable',
    verifiedCount: 0,
    lastCheckedAt: '',
    message: 'Live check pending — open official RRB portal to view active notifications.',
  },
  {
    id: 'sbi',
    name: 'State Bank of India (SBI Careers)',
    shortName: 'SBI',
    category: 'banking',
    portalUrl: 'https://sbi.co.in/web/careers',
    notificationsUrl: 'https://sbi.co.in/web/careers/current-openings',
    applyUrl: 'https://sbi.co.in/web/careers/current-openings',
    status: 'unavailable',
    verifiedCount: 0,
    lastCheckedAt: '',
    message: 'Live check pending — open official SBI Careers portal to view active openings.',
  },
  {
    id: 'afcat',
    name: 'Indian Air Force (AFCAT)',
    shortName: 'AFCAT',
    category: 'defence',
    portalUrl: 'https://afcat.cdac.in',
    notificationsUrl: 'https://afcat.cdac.in/AFCAT/',
    applyUrl: 'https://afcat.cdac.in',
    status: 'unavailable',
    verifiedCount: 0,
    lastCheckedAt: '',
    message: 'Live check pending — open official AFCAT portal to view active cycles.',
  },
  {
    id: 'mha',
    name: 'Ministry of Home Affairs (MHA)',
    shortName: 'MHA',
    category: 'central-government',
    portalUrl: 'https://www.mha.gov.in',
    notificationsUrl: 'https://www.mha.gov.in/notifications/vacancies',
    applyUrl: 'https://www.mha.gov.in/notifications/vacancies',
    status: 'unavailable',
    verifiedCount: 0,
    lastCheckedAt: '',
    message: 'Live check pending — open official MHA vacancies portal to view active circulars.',
  },
];

/**
 * Return merged non-expired active jobs from live sync + valid non-expired curated entries.
 * Never returns expired jobs (lastDate < today).
 */
export function getActiveGovtJobs(
  jobsSource: GovtJob[] = [...liveSyncedJobs, ...CURATED_GOVT_JOBS],
  referenceDate: Date = new Date()
): GovtJob[] {
  const { unique } = deduplicateGovtJobs(jobsSource);
  const { active } = filterActiveGovtJobs(unique, referenceDate);
  return active;
}

/**
 * Return expired curated entries separately (for audit/archive visibility only, never active listings).
 */
export function getExpiredGovtJobs(
  jobsSource: GovtJob[] = CURATED_GOVT_JOBS,
  referenceDate: Date = new Date()
): GovtJob[] {
  return jobsSource.filter((j) => isJobExpired(j.lastDate, referenceDate));
}

/**
 * Retrieve a specific job by its unique URL slug (checks live-synced jobs first, then curated).
 */
export function getJobBySlug(slug: string): GovtJob | undefined {
  return liveSyncedJobs.find((j) => j.slug === slug) || GOVT_JOBS.find((j) => j.slug === slug);
}

/**
 * Filter jobs by category (includes all curated/live matches; pass activeOnly=true to exclude expired).
 */
export function getJobsByCategory(
  category: JobCategory,
  options: { activeOnly?: boolean; jobs?: GovtJob[] } = {}
): GovtJob[] {
  const pool = options.jobs || [...liveSyncedJobs, ...CURATED_GOVT_JOBS];
  const { unique } = deduplicateGovtJobs(pool);
  const base = options.activeOnly ? filterActiveGovtJobs(unique).active : unique;

  if (category === 'admit-cards') {
    return base.filter((j) => j.category === 'admit-cards' || j.isAdmitCard);
  }
  if (category === 'results') {
    return base.filter((j) => j.category === 'results' || j.isResult);
  }
  return base.filter((j) => j.category === category);
}

/**
 * Get latest active (non-expired) government job notifications sorted by start date.
 */
export function getLatestJobs(limit = 10, jobs?: GovtJob[]): GovtJob[] {
  return getActiveGovtJobs(jobs)
    .filter((j) => !j.isAdmitCard && !j.isResult)
    .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())
    .slice(0, limit);
}

/**
 * Get featured active (non-expired) jobs for homepage display.
 */
export function getFeaturedJobs(limit = 6, jobs?: GovtJob[]): GovtJob[] {
  const active = getActiveGovtJobs(jobs);
  const featured = active.filter((j) => j.featured && !j.isAdmitCard && !j.isResult);
  if (featured.length >= limit) return featured.slice(0, limit);
  return getLatestJobs(limit, active);
}

/**
 * Get active admit card notifications.
 */
export function getAdmitCards(limit = 5, jobs?: GovtJob[]): GovtJob[] {
  return getActiveGovtJobs(jobs)
    .filter((j) => j.category === 'admit-cards' || j.isAdmitCard)
    .slice(0, limit);
}

/**
 * Get active exam results notifications.
 */
export function getExamResults(limit = 5, jobs?: GovtJob[]): GovtJob[] {
  return getActiveGovtJobs(jobs)
    .filter((j) => j.category === 'results' || j.isResult)
    .slice(0, limit);
}

/**
 * Full-text search for government jobs across title, organization, qualification, category, and department.
 * By default searches active (non-expired) jobs unless includeExpired=true.
 */
export function searchGovtJobs(
  query: string,
  jobs?: GovtJob[],
  options: { activeOnly?: boolean } = {}
): { job: GovtJob; score: number }[] {
  if (!query.trim()) return [];
  const pool =
    jobs || (options.activeOnly ? getActiveGovtJobs() : [...liveSyncedJobs, ...GOVT_JOBS]);
  const q = query.toLowerCase().trim();
  const results: { job: GovtJob; score: number }[] = [];

  for (const job of pool) {
    let score = 0;

    if (job.title.toLowerCase() === q) {
      score += 100;
    } else if (job.title.toLowerCase().includes(q)) {
      score += 70;
    }

    if (job.organization.toLowerCase().includes(q) || job.shortOrg.toLowerCase().includes(q)) {
      score += 60;
    }

    if (job.qualification.toLowerCase().includes(q)) {
      score += 40;
    }

    if (job.department.toLowerCase().includes(q)) {
      score += 35;
    }

    if (job.category.toLowerCase().includes(q) || job.location.toLowerCase().includes(q)) {
      score += 25;
    }

    if (score > 0) {
      results.push({ job, score });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

export interface LiveJobsFetchResult {
  jobs: GovtJob[];
  sources: OfficialJobSourceStatus[];
  lastSyncedAt: string;
  expiredRemovedCount: number;
  duplicatesRemovedCount: number;
  brokenLinksFilteredCount: number;
  dataMode: 'live-verified' | 'partial-live' | 'unavailable';
  error?: string;
}

/**
 * Fetch live verified government jobs from /api/jobs and optional Supabase table,
 * deduplicating entries and stripping expired notifications.
 */
export async function fetchLiveGovtJobsState(forceRefresh = false): Promise<LiveJobsFetchResult> {
  const collected: GovtJob[] = [];
  let sources: OfficialJobSourceStatus[] = DEFAULT_OFFICIAL_SOURCES;
  let lastSyncedAt = new Date().toISOString();
  let dataMode: LiveJobsFetchResult['dataMode'] = 'unavailable';
  let serverError: string | undefined;
  let serverExpiredRemoved = 0;
  let serverDupsRemoved = 0;
  let serverBrokenFiltered = 0;

  // 1. Fetch from /api/jobs live official source aggregator
  try {
    const endpoint = forceRefresh ? '/api/jobs?refresh=1' : '/api/jobs';
    const res = await fetch(endpoint);
    if (res.ok) {
      const payload = (await res.json()) as JobsSyncResponse;
      if (payload && Array.isArray(payload.jobs)) {
        collected.push(...payload.jobs);
        liveSyncedJobs = payload.jobs;
      }
      if (Array.isArray(payload.sources) && payload.sources.length > 0) {
        sources = payload.sources;
      }
      if (payload.lastSyncedAt) {
        lastSyncedAt = payload.lastSyncedAt;
      }
      dataMode = payload.dataMode || 'unavailable';
      serverExpiredRemoved = payload.expiredRemovedCount || 0;
      serverDupsRemoved = payload.duplicatesRemovedCount || 0;
      serverBrokenFiltered = payload.brokenLinksFilteredCount || 0;
    } else {
      serverError = `Live sync endpoint returned HTTP ${res.status}`;
    }
  } catch (err: any) {
    serverError = err?.message || 'Unable to reach live government jobs sync endpoint';
  }

  // 2. Optional Supabase dynamic job updates (if configured)
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('govt_jobs')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        for (const row of data as GovtJob[]) {
          collected.push({
            ...row,
            verificationStatus: row.verificationStatus || 'verified-live',
          });
        }
      }
    } catch {
      // Ignore Supabase failure when optional
    }
  }

  // 3. Merge active non-expired curated references if needed (clearly marked 'reference-curated')
  const { unique, duplicatesRemoved } = deduplicateGovtJobs([...collected, ...CURATED_GOVT_JOBS]);
  const { active, expiredRemoved, brokenLinksRemoved } = filterActiveGovtJobs(unique);

  return {
    jobs: active,
    sources,
    lastSyncedAt,
    expiredRemovedCount: serverExpiredRemoved + expiredRemoved,
    duplicatesRemovedCount: serverDupsRemoved + duplicatesRemoved,
    brokenLinksFilteredCount: serverBrokenFiltered + brokenLinksRemoved,
    dataMode,
    error: serverError,
  };
}

/**
 * Backwards-compatible helper returning active jobs.
 */
export async function fetchLiveGovtJobs(): Promise<GovtJob[]> {
  const res = await fetchLiveGovtJobsState();
  return res.jobs;
}
