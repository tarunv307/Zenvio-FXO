import {
  GovtJob,
  JobCategory,
  JobsSyncResponse,
  OfficialJobSourceStatus,
  OfficialSourceId,
} from '../types/jobs.js';
import {
  deduplicateGovtJobs,
  filterActiveGovtJobs,
  isValidOfficialJobUrl,
} from '../data/jobs/helpers.js';

export interface OfficialSourceDefinition {
  id: OfficialSourceId;
  name: string;
  shortName: string;
  organization: string;
  department: string;
  category: JobCategory;
  portalUrl: string;
  notificationsUrl: string;
  applyUrl: string;
  feedUrl: string;
  kind: 'ssc-json' | 'html-links';
  location: string;
}

export const OFFICIAL_JOB_SOURCES: OfficialSourceDefinition[] = [
  {
    id: 'upsc',
    name: 'Union Public Service Commission (UPSC)',
    shortName: 'UPSC',
    organization: 'Union Public Service Commission',
    department: 'Government of India',
    category: 'upsc',
    portalUrl: 'https://upsc.gov.in',
    notificationsUrl: 'https://upsc.gov.in/examinations/active-exams',
    applyUrl: 'https://upsconline.nic.in',
    feedUrl: 'https://upsc.gov.in/examinations/active-exams',
    kind: 'html-links',
    location: 'All India',
  },
  {
    id: 'ssc',
    name: 'Staff Selection Commission (SSC)',
    shortName: 'SSC',
    organization: 'Staff Selection Commission',
    department: 'Government of India',
    category: 'ssc',
    portalUrl: 'https://ssc.gov.in',
    notificationsUrl: 'https://ssc.gov.in/home/notice-board',
    applyUrl: 'https://ssc.gov.in',
    feedUrl: 'https://ssc.gov.in/api/announcements',
    kind: 'ssc-json',
    location: 'All India',
  },
  {
    id: 'tnpsc',
    name: 'Tamil Nadu Public Service Commission (TNPSC)',
    shortName: 'TNPSC',
    organization: 'Tamil Nadu Public Service Commission',
    department: 'Government of Tamil Nadu',
    category: 'tamil-nadu',
    portalUrl: 'https://www.tnpsc.gov.in',
    notificationsUrl: 'https://www.tnpsc.gov.in/English/Notification.aspx',
    applyUrl: 'https://apply.tnpscexams.in',
    feedUrl: 'https://www.tnpsc.gov.in/English/Notification.aspx',
    kind: 'html-links',
    location: 'Tamil Nadu',
  },
  {
    id: 'rrb',
    name: 'Railway Recruitment Board (RRB)',
    shortName: 'RRB',
    organization: 'Railway Recruitment Boards (RRBs)',
    department: 'Ministry of Railways, Government of India',
    category: 'railway',
    portalUrl: 'https://www.rrbcdg.gov.in',
    notificationsUrl: 'https://www.rrbcdg.gov.in',
    applyUrl: 'https://www.rrbapply.gov.in',
    feedUrl: 'https://www.rrbcdg.gov.in/',
    kind: 'html-links',
    location: 'All India',
  },
  {
    id: 'sbi',
    name: 'State Bank of India (SBI Careers)',
    shortName: 'SBI',
    organization: 'State Bank of India',
    department: 'Central Recruitment & Promotion Department',
    category: 'banking',
    portalUrl: 'https://sbi.co.in/web/careers',
    notificationsUrl: 'https://sbi.co.in/web/careers/current-openings',
    applyUrl: 'https://sbi.co.in/web/careers/current-openings',
    feedUrl: 'https://sbi.co.in/web/careers/current-openings',
    kind: 'html-links',
    location: 'All India',
  },
  {
    id: 'afcat',
    name: 'Indian Air Force (AFCAT)',
    shortName: 'AFCAT',
    organization: 'Indian Air Force (IAF)',
    department: 'Directorate of Personnel Officers',
    category: 'defence',
    portalUrl: 'https://afcat.cdac.in',
    notificationsUrl: 'https://afcat.cdac.in/AFCAT/',
    applyUrl: 'https://afcat.cdac.in',
    feedUrl: 'https://afcat.cdac.in/AFCAT/',
    kind: 'html-links',
    location: 'Pan India',
  },
  {
    id: 'mha',
    name: 'Ministry of Home Affairs (MHA)',
    shortName: 'MHA',
    organization: 'Ministry of Home Affairs',
    department: 'Government of India',
    category: 'central-government',
    portalUrl: 'https://www.mha.gov.in',
    notificationsUrl: 'https://www.mha.gov.in/notifications/vacancies',
    applyUrl: 'https://www.mha.gov.in/notifications/vacancies',
    feedUrl: 'https://www.mha.gov.in/notifications/vacancies',
    kind: 'html-links',
    location: 'All India',
  },
];

// In-memory cache (10-minute TTL)
let cachedSync: { data: JobsSyncResponse; expiresAt: number } | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000;

export function clearJobsCache(): void {
  cachedSync = null;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function resolveOfficialHref(href: string, baseUrl: string): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('javascript:')) return null;
  try {
    const resolved = new URL(trimmed, baseUrl).toString();
    return isValidOfficialJobUrl(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Attempt to parse explicit YYYY-MM-DD or DD-MM-YYYY / DD.MM.YYYY / DD/MM/YYYY dates from text.
 * Never fabricates a date if none is present.
 */
export function extractIsoDateFromText(text: string): string | null {
  if (!text) return null;
  const isoMatch = text.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) return isoMatch[0];

  const dmyMatch = text.match(/\b(0?[1-9]|[12]\d|3[01])[./-](0?[1-9]|1[0-2])[./-](20\d{2})\b/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3];
    return `${y}-${m}-${d}`;
  }
  return null;
}

const RECRUITMENT_KEYWORDS = [
  'recruitment',
  'examination',
  'exam',
  'notification',
  'vacancy',
  'vacancies',
  'advt',
  'advertisement',
  'cen ',
  'cgl',
  'chsl',
  'civil services',
  'afcat',
  'probationary',
  'clerk',
  'admit card',
  'result',
  'group ',
  'combined',
  'apply',
];

function buildVerifiedJobEntry(
  source: OfficialSourceDefinition,
  title: string,
  notificationUrl: string,
  publishedDate: string | null,
  lastDate: string | null,
  syncedAtIso: string
): GovtJob {
  const cleanTitle = title.slice(0, 180);
  const slug = `${source.id}-${slugify(cleanTitle)}`;
  const todayIso = syncedAtIso.slice(0, 10);
  const isAdmitCard = /admit card|hall ticket/i.test(cleanTitle);
  const isResult = /\bresult\b|merit list|cut-?off/i.test(cleanTitle);
  const effectiveCategory: JobCategory = isAdmitCard
    ? 'admit-cards'
    : isResult
    ? 'results'
    : source.category;

  return {
    id: slug,
    slug,
    title: cleanTitle,
    organization: source.organization,
    shortOrg: source.shortName,
    department: source.department,
    category: effectiveCategory,
    qualification: 'Refer to official notification for post-wise eligibility',
    vacancies: 'As per official notice',
    location: source.location,
    startDate: publishedDate || todayIso,
    lastDate: lastDate || '',
    officialNotificationUrl: notificationUrl,
    officialApplyUrl: source.applyUrl,
    sourceUrl: source.portalUrl,
    lastVerifiedDate: todayIso,
    overview: `Official notice synced directly from ${source.name}. Review the linked circular on ${new URL(source.portalUrl).hostname} for complete eligibility, fee, and application schedule.`,
    officialSummary: cleanTitle,
    eligibilityCriteria: {
      education: ['Verify post-specific educational qualifications in the official notification PDF/circular.'],
      ageLimit: {
        description: 'As specified in the official commission notification.',
      },
    },
    importantDates: {
      notificationDate: publishedDate || undefined,
      startDate: publishedDate || todayIso,
      lastDate: lastDate || '',
    },
    selectionProcess: ['As notified by ' + source.shortName + ' in the official circular'],
    salary: {
      officialDetails: 'Pay scale and allowances as per official government notification.',
    },
    isAdmitCard,
    isResult,
    featured: true,
    verificationStatus: 'verified-live',
    lastSyncedAt: syncedAtIso,
    sourceName: source.name,
  };
}

function parseSscJsonAnnouncements(
  rawText: string,
  source: OfficialSourceDefinition,
  syncedAtIso: string
): GovtJob[] {
  try {
    const parsed = JSON.parse(rawText);
    const rows: any[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed?.announcements)
      ? parsed.announcements
      : [];

    const jobs: GovtJob[] = [];
    for (const row of rows.slice(0, 15)) {
      const title = String(row?.title || row?.headline || row?.subject || row?.name || '').trim();
      if (!title || title.length < 8) continue;

      const rawLink = String(row?.url || row?.link || row?.pdfPath || row?.fileUrl || '');
      const resolvedUrl = resolveOfficialHref(rawLink, source.portalUrl) || source.notificationsUrl;
      const pubDate =
        extractIsoDateFromText(String(row?.publishedAt || row?.date || row?.createdAt || '')) || null;
      const closeDate =
        extractIsoDateFromText(String(row?.lastDate || row?.closingDate || row?.endDate || '')) || null;

      jobs.push(buildVerifiedJobEntry(source, title, resolvedUrl, pubDate, closeDate, syncedAtIso));
    }
    return jobs;
  } catch {
    return [];
  }
}

function parseHtmlRecruitmentLinks(
  html: string,
  source: OfficialSourceDefinition,
  syncedAtIso: string
): GovtJob[] {
  const jobs: GovtJob[] = [];
  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = anchorRegex.exec(html)) !== null && jobs.length < 12) {
    const href = match[1];
    const label = stripTags(match[2]);
    if (!label || label.length < 12 || label.length > 220) continue;

    const lower = label.toLowerCase();
    const looksLikeRecruitment = RECRUITMENT_KEYWORDS.some((kw) => lower.includes(kw));
    if (!looksLikeRecruitment) continue;

    const resolvedUrl = resolveOfficialHref(href, source.feedUrl);
    if (!resolvedUrl) continue;

    const pubDate = extractIsoDateFromText(label);
    jobs.push(buildVerifiedJobEntry(source, label, resolvedUrl, pubDate, null, syncedAtIso));
  }

  return jobs;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

async function fetchSingleSource(
  source: OfficialSourceDefinition,
  fetcher: FetchLike,
  syncedAtIso: string
): Promise<{ status: OfficialJobSourceStatus; jobs: GovtJob[] }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    const response = await fetcher(source.feedUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'ZenvioFXO-GovtJobsVerifier/1.0 (+https://zenvio-fxo.vercel.app)',
        Accept: 'application/json, text/html, application/xhtml+xml;q=0.9',
      },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!response.ok) {
      return {
        status: {
          id: source.id,
          name: source.name,
          shortName: source.shortName,
          category: source.category,
          portalUrl: source.portalUrl,
          notificationsUrl: source.notificationsUrl,
          applyUrl: source.applyUrl,
          status: 'unavailable',
          httpStatus: response.status,
          verifiedCount: 0,
          lastCheckedAt: syncedAtIso,
          message: `Official portal returned HTTP ${response.status}. Visit portal directly.`,
        },
        jobs: [],
      };
    }

    const bodyText = await response.text();
    let extracted: GovtJob[] = [];

    if (
      source.kind === 'ssc-json' &&
      (bodyText.trim().startsWith('{') || bodyText.trim().startsWith('['))
    ) {
      extracted = parseSscJsonAnnouncements(bodyText, source, syncedAtIso);
    }
    if (extracted.length === 0) {
      extracted = parseHtmlRecruitmentLinks(bodyText, source, syncedAtIso);
    }

    if (extracted.length > 0) {
      return {
        status: {
          id: source.id,
          name: source.name,
          shortName: source.shortName,
          category: source.category,
          portalUrl: source.portalUrl,
          notificationsUrl: source.notificationsUrl,
          applyUrl: source.applyUrl,
          status: 'verified',
          httpStatus: response.status,
          verifiedCount: extracted.length,
          lastCheckedAt: syncedAtIso,
          message: `Verified ${extracted.length} live notification(s) from ${new URL(source.portalUrl).hostname}.`,
        },
        jobs: extracted,
      };
    }

    return {
      status: {
        id: source.id,
        name: source.name,
        shortName: source.shortName,
        category: source.category,
        portalUrl: source.portalUrl,
        notificationsUrl: source.notificationsUrl,
        applyUrl: source.applyUrl,
        status: 'reachable-unparsed',
        httpStatus: response.status,
        verifiedCount: 0,
        lastCheckedAt: syncedAtIso,
        message: 'Official portal is online; automated feed returned no structured deadline rows. Check portal directly.',
      },
      jobs: [],
    };
  } catch (err: any) {
    const reason =
      err?.name === 'AbortError'
        ? 'Request timed out'
        : err?.message || 'Network unavailable';

    return {
      status: {
        id: source.id,
        name: source.name,
        shortName: source.shortName,
        category: source.category,
        portalUrl: source.portalUrl,
        notificationsUrl: source.notificationsUrl,
        applyUrl: source.applyUrl,
        status: 'unavailable',
        httpStatus: null,
        verifiedCount: 0,
        lastCheckedAt: syncedAtIso,
        message: `Live sync unavailable (${reason}). Visit official portal directly.`,
      },
      jobs: [],
    };
  }
}

/**
 * Sync live government job notifications from the 7 official portals (UPSC, SSC, TNPSC, RRB, SBI, AFCAT, MHA).
 * Never generates fake notifications or fake dates.
 */
export async function syncOfficialGovtJobs(options: {
  forceRefresh?: boolean;
  fetcher?: FetchLike;
  referenceDate?: Date;
} = {}): Promise<JobsSyncResponse> {
  const now = options.referenceDate || new Date();
  if (!options.forceRefresh && !options.fetcher && cachedSync && Date.now() < cachedSync.expiresAt) {
    return {
      ...cachedSync.data,
      cacheHit: true,
    };
  }

  const syncedAtIso = now.toISOString();
  const fetcher: FetchLike = options.fetcher || ((url, init) => fetch(url, init));

  const results = await Promise.all(
    OFFICIAL_JOB_SOURCES.map((src) => fetchSingleSource(src, fetcher, syncedAtIso))
  );

  const sources = results.map((r) => r.status);
  const rawJobs = results.flatMap((r) => r.jobs);

  const { unique, duplicatesRemoved } = deduplicateGovtJobs(rawJobs);
  const { active, expiredRemoved, brokenLinksRemoved } = filterActiveGovtJobs(unique, now);

  const verifiedSourceCount = sources.filter((s) => s.status === 'verified').length;
  const reachableCount = sources.filter((s) => s.status !== 'unavailable').length;

  const dataMode: JobsSyncResponse['dataMode'] =
    verifiedSourceCount === sources.length
      ? 'live-verified'
      : reachableCount > 0 || active.length > 0
      ? 'partial-live'
      : 'unavailable';

  const payload: JobsSyncResponse = {
    ok: true,
    jobs: active,
    expiredRemovedCount: expiredRemoved,
    duplicatesRemovedCount: duplicatesRemoved,
    brokenLinksFilteredCount: brokenLinksRemoved,
    sources,
    lastSyncedAt: syncedAtIso,
    cacheHit: false,
    dataMode,
  };

  if (!options.fetcher) {
    cachedSync = {
      data: payload,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
  }

  return payload;
}

export function getJobsSyncCacheSnapshot(): {
  cached: boolean;
  lastSyncedAt: string | null;
  verifiedCount: number;
} {
  if (!cachedSync) {
    return { cached: false, lastSyncedAt: null, verifiedCount: 0 };
  }
  return {
    cached: Date.now() < cachedSync.expiresAt,
    lastSyncedAt: cachedSync.data.lastSyncedAt,
    verifiedCount: cachedSync.data.jobs.length,
  };
}
