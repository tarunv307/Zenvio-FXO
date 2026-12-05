import { getSystemHealthReport } from '../src/server/healthHandler.js';

/**
 * Serverless Health Check Endpoint
 * GET /api/health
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
    const report = getSystemHealthReport();
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(report);
  } catch (err: any) {
    return res.status(500).json({
      ok: false,
      status: 'degraded',
      error: err?.message || 'Health check failed.',
      checkedAt: new Date().toISOString(),
    });
  }
}
