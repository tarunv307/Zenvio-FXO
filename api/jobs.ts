import { syncOfficialGovtJobs } from '../src/server/jobsHandler.js';

/**
 * Serverless Function Handler for Live Official Government Jobs Sync
 * GET /api/jobs?refresh=1
 */
export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  try {
    const rawUrl = String(req.url || '');
    const forceRefresh = rawUrl.includes('refresh=1') || rawUrl.includes('refresh=true');
    const result = await syncOfficialGovtJobs({ forceRefresh });
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json(result);
  } catch (err: any) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Failed to sync official government job sources.',
      lastSyncedAt: new Date().toISOString(),
    });
  }
}
