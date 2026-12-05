import { GovtJob, JobStatus } from '../../types/jobs.js';

const OFFICIAL_GOVT_HOST_SUFFIXES = [
  '.gov.in',
  '.nic.in',
  '.cdac.in',
  'sbi.co.in',
  'bank.sbi',
  'ibps.in',
  'rbi.org.in',
];

/**
 * Validate that an external notification/application URL uses HTTPS and points
 * to a legitimate official domain (or non-empty safe URL).
 */
export function isValidOfficialJobUrl(rawUrl?: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) return false;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_GOVT_HOST_SUFFIXES.some(
      (suffix) => host === suffix.replace(/^\./, '') || host.endsWith(suffix)
    );
  } catch {
    return false;
  }
}

/**
 * Check whether a job's deadline (YYYY-MM-DD) has passed relative to referenceDate.
 */
export function isJobExpired(lastDateStr?: string, referenceDate: Date = new Date()): boolean {
  if (!lastDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(lastDateStr)) {
    return false;
  }
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();

  const [lastY, lastM, lastD] = lastDateStr.split('-').map(Number);
  const lastDate = new Date(lastY, lastM - 1, lastD, 23, 59, 59).getTime();
  return today > lastDate;
}

/**
 * Deduplicate job notifications by slug, ID, and normalized (shortOrg + title).
 * Prefers live-verified notifications and more recent lastVerifiedDate.
 */
export function deduplicateGovtJobs(jobs: GovtJob[]): {
  unique: GovtJob[];
  duplicatesRemoved: number;
} {
  const byKey = new Map<string, GovtJob>();
  const seenIds = new Set<string>();
  let duplicatesRemoved = 0;

  const rankJob = (j: GovtJob): number => {
    const liveScore = j.verificationStatus === 'verified-live' ? 1000 : 0;
    const dateScore = j.lastVerifiedDate ? Date.parse(j.lastVerifiedDate) || 0 : 0;
    return liveScore + dateScore / 1e10;
  };

  for (const job of jobs) {
    const normalizedTitle = job.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const normalizedOrg = job.shortOrg.toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
    const semanticKey = `${normalizedOrg}::${normalizedTitle}`;

    if (seenIds.has(job.id) && !byKey.has(semanticKey)) {
      duplicatesRemoved++;
      continue;
    }

    const existing = byKey.get(semanticKey);
    if (existing) {
      duplicatesRemoved++;
      if (rankJob(job) > rankJob(existing)) {
        byKey.set(semanticKey, job);
      }
    } else {
      seenIds.add(job.id);
      byKey.set(semanticKey, job);
    }
  }

  return {
    unique: Array.from(byKey.values()),
    duplicatesRemoved,
  };
}

/**
 * Filter out expired jobs and jobs with broken/invalid URLs from active listings.
 */
export function filterActiveGovtJobs(
  jobs: GovtJob[],
  referenceDate: Date = new Date()
): {
  active: GovtJob[];
  expiredRemoved: number;
  brokenLinksRemoved: number;
} {
  const active: GovtJob[] = [];
  let expiredRemoved = 0;
  let brokenLinksRemoved = 0;

  for (const job of jobs) {
    if (isJobExpired(job.lastDate, referenceDate)) {
      expiredRemoved++;
      continue;
    }
    if (
      !isValidOfficialJobUrl(job.officialNotificationUrl) ||
      !isValidOfficialJobUrl(job.sourceUrl)
    ) {
      brokenLinksRemoved++;
      continue;
    }
    active.push(job);
  }

  return { active, expiredRemoved, brokenLinksRemoved };
}

/**
 * Automatically mark job status based on application start and end dates.
 * - If current date > lastDate -> CLOSED
 * - If days remaining <= 3 -> CLOSING SOON
 * - If days since startDate <= 7 -> NEW
 * - Else -> APPLY NOW
 */
export function computeJobStatus(
  startDateStr: string,
  lastDateStr: string,
  referenceDate: Date = new Date()
): JobStatus {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();

  if (!lastDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(lastDateStr)) {
    return 'APPLY NOW';
  }

  const [lastY, lastM, lastD] = lastDateStr.split('-').map(Number);
  const lastDate = new Date(lastY, lastM - 1, lastD, 23, 59, 59).getTime();

  if (today > lastDate) {
    return 'CLOSED';
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysRemaining = Math.ceil((lastDate - today) / msPerDay);

  if (daysRemaining <= 3) {
    return 'CLOSING SOON';
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(startDateStr)) {
    const [startY, startM, startD] = startDateStr.split('-').map(Number);
    const startDate = new Date(startY, startM - 1, startD).getTime();
    const daysSinceStart = Math.floor((today - startDate) / msPerDay);

    if (daysSinceStart >= 0 && daysSinceStart <= 7) {
      return 'NEW';
    }
  }

  return 'APPLY NOW';
}

/**
 * Format date string (YYYY-MM-DD) into readable format (e.g., "15 Nov 2026")
 */
export function formatGovtDate(dateStr?: string): string {
  if (!dateStr) return 'TBA';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

/**
 * Return appropriate CSS styling for status badges
 */
export function getStatusBadgeStyle(status: JobStatus): { bg: string; text: string; border: string } {
  switch (status) {
    case 'NEW':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
      };
    case 'APPLY NOW':
      return {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
      };
    case 'CLOSING SOON':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-300',
      };
    case 'CLOSED':
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-500',
        border: 'border-slate-200',
      };
  }
}
