import { describe, it, expect } from 'vitest';
import {
  GOVT_JOBS,
  JOB_CATEGORIES,
  getJobBySlug,
  getJobsByCategory,
  searchGovtJobs,
  computeJobStatus,
  formatGovtDate,
  deduplicateGovtJobs,
  filterActiveGovtJobs,
  isValidOfficialJobUrl,
} from '../data/jobs';
import {
  OFFICIAL_JOB_SOURCES,
  syncOfficialGovtJobs,
  clearJobsCache,
} from '../server/jobsHandler';
import { getSystemHealthReport } from '../server/healthHandler';

describe('Government Jobs Data System', () => {
  it('contains valid curated government jobs with required authoritative fields', () => {
    expect(GOVT_JOBS.length).toBeGreaterThan(0);

    for (const job of GOVT_JOBS) {
      expect(job.id).toBeTruthy();
      expect(job.slug).toBeTruthy();
      expect(job.title).toBeTruthy();
      expect(job.organization).toBeTruthy();
      expect(job.shortOrg).toBeTruthy();
      expect(job.department).toBeTruthy();
      expect(job.category).toBeTruthy();
      expect(job.qualification).toBeTruthy();
      expect(job.vacancies).toBeDefined();
      expect(job.location).toBeTruthy();
      expect(job.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(job.lastDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(isValidOfficialJobUrl(job.officialNotificationUrl)).toBe(true);
      expect(isValidOfficialJobUrl(job.sourceUrl)).toBe(true);
      expect(job.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(job.overview).toBeTruthy();
      expect(job.officialSummary).toBeTruthy();
      expect(job.eligibilityCriteria.education.length).toBeGreaterThan(0);
      expect(job.eligibilityCriteria.ageLimit.description).toBeTruthy();
    }
  });

  it('registers all 7 required official recruitment sources (UPSC, SSC, TNPSC, RRB, SBI, AFCAT, MHA)', () => {
    const ids = OFFICIAL_JOB_SOURCES.map((s) => s.id);
    expect(ids).toEqual(['upsc', 'ssc', 'tnpsc', 'rrb', 'sbi', 'afcat', 'mha']);
    for (const src of OFFICIAL_JOB_SOURCES) {
      expect(isValidOfficialJobUrl(src.portalUrl)).toBe(true);
      expect(isValidOfficialJobUrl(src.notificationsUrl)).toBe(true);
    }
  });

  it('contains all required job categories', () => {
    const requiredCategories = [
      'central-government',
      'tamil-nadu',
      'railway',
      'ssc',
      'upsc',
      'banking',
      'defence',
      'admit-cards',
      'results',
    ];

    for (const cat of requiredCategories) {
      const found = JOB_CATEGORIES.find((c) => c.id === cat);
      expect(found).toBeDefined();
      expect(found?.path).toBe(`/jobs/${cat}`);
    }
  });

  it('correctly retrieves job by slug', () => {
    const job = getJobBySlug('upsc-civil-services-examination-2026');
    expect(job).toBeDefined();
    expect(job?.shortOrg).toBe('UPSC');
    expect(job?.title).toContain('Civil Services');
  });

  it('filters jobs by category', () => {
    const tnJobs = getJobsByCategory('tamil-nadu');
    expect(tnJobs.length).toBeGreaterThan(0);
    expect(tnJobs.every((j) => j.category === 'tamil-nadu')).toBe(true);

    const railwayJobs = getJobsByCategory('railway');
    expect(railwayJobs.length).toBeGreaterThan(0);
    expect(railwayJobs.every((j) => j.category === 'railway')).toBe(true);
  });

  it('computes status based on application deadlines', () => {
    const closedStatus = computeJobStatus('2020-01-01', '2020-02-01');
    expect(closedStatus).toBe('CLOSED');

    const openStatus = computeJobStatus('2026-01-01', '2030-12-31');
    expect(openStatus).toBe('APPLY NOW');
  });

  it('removes expired jobs and broken non-official URLs from active listings', () => {
    const refDate = new Date('2026-12-05T12:00:00Z');
    const sample = [
      { ...GOVT_JOBS[0], id: 'expired-1', slug: 'expired-1', lastDate: '2026-11-20' },
      {
        ...GOVT_JOBS[0],
        id: 'broken-1',
        slug: 'broken-1',
        lastDate: '2026-12-25',
        officialNotificationUrl: 'http://fake-untrusted-site.example.com/job',
      },
      { ...GOVT_JOBS[0], id: 'active-1', slug: 'active-1', lastDate: '2026-12-25' },
    ];

    const { active, expiredRemoved, brokenLinksRemoved } = filterActiveGovtJobs(sample, refDate);
    expect(expiredRemoved).toBe(1);
    expect(brokenLinksRemoved).toBe(1);
    expect(active.map((j) => j.id)).toEqual(['active-1']);
  });

  it('deduplicates notifications and prefers live-verified entries', () => {
    const dupes = [
      {
        ...GOVT_JOBS[0],
        id: 'curated-upsc',
        verificationStatus: 'reference-curated' as const,
      },
      {
        ...GOVT_JOBS[0],
        id: 'live-upsc',
        verificationStatus: 'verified-live' as const,
      },
    ];

    const { unique, duplicatesRemoved } = deduplicateGovtJobs(dupes);
    expect(duplicatesRemoved).toBe(1);
    expect(unique.length).toBe(1);
    expect(unique[0].verificationStatus).toBe('verified-live');
  });

  it('syncs live official sources honestly and marks unreachable feeds unavailable without faking data', async () => {
    clearJobsCache();
    const mockFetcher = async (url: string) => {
      if (url.includes('ssc.gov.in')) {
        return new Response(
          JSON.stringify([
            {
              title: 'Combined Graduate Level Recruitment Notification 2027',
              url: '/notices/cgl-2027.pdf',
              publishedAt: '2026-12-04',
              lastDate: '2027-01-15',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('upsc.gov.in')) {
        return new Response(
          '<a href="/examinations/active-exams/cse-2027">Civil Services Examination 2027 Official Notification</a>',
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      throw new Error('Network unreachable');
    };

    const result = await syncOfficialGovtJobs({
      fetcher: mockFetcher,
      referenceDate: new Date('2026-12-05T12:00:00Z'),
    });

    expect(result.ok).toBe(true);
    expect(result.jobs.length).toBe(2);
    expect(result.jobs.every((j) => j.verificationStatus === 'verified-live')).toBe(true);

    const ssc = result.sources.find((s) => s.id === 'ssc');
    const upsc = result.sources.find((s) => s.id === 'upsc');
    const tnpsc = result.sources.find((s) => s.id === 'tnpsc');
    expect(ssc?.status).toBe('verified');
    expect(upsc?.status).toBe('verified');
    expect(tnpsc?.status).toBe('unavailable');
    expect(result.dataMode).toBe('partial-live');
  });

  it('formats dates into human-readable strings', () => {
    expect(formatGovtDate('2026-11-30')).toContain('Nov');
    expect(formatGovtDate('2026-11-30')).toContain('2026');
    expect(formatGovtDate(undefined)).toBe('TBA');
  });

  it('searches jobs by acronym and keyword accurately', () => {
    const upscResults = searchGovtJobs('UPSC');
    expect(upscResults.length).toBeGreaterThan(0);
    expect(upscResults[0].job.shortOrg).toBe('UPSC');

    const tnpscResults = searchGovtJobs('Tamil Nadu');
    expect(tnpscResults.length).toBeGreaterThan(0);
  });

  it('reports real-time system health report with timestamp', () => {
    const report = getSystemHealthReport();
    expect(report.ok).toBe(true);
    expect(report.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(report.services.govtJobs.officialSourcesCount).toBe(7);
  });
});
