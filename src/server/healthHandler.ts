import { getAIStatus } from './aiHandler.js';
import { getImageAIStatus } from './imageHandler.js';
import { getJobsSyncCacheSnapshot, OFFICIAL_JOB_SOURCES } from './jobsHandler.js';

export interface SystemHealthReport {
  ok: boolean;
  status: 'healthy' | 'degraded';
  checkedAt: string;
  services: {
    browserTools: {
      status: 'operational';
      mode: 'client-side';
    };
    aiText: {
      status: 'configured' | 'unconfigured';
      configured: boolean;
      provider: string | null;
    };
    aiImage: {
      status: 'configured' | 'local-fallback';
      configured: boolean;
      configuredProviders: string[];
    };
    govtJobs: {
      status: 'cached' | 'standby';
      officialSourcesCount: number;
      lastSyncedAt: string | null;
      verifiedCount: number;
    };
    storage: {
      supabaseConfigured: boolean;
      firebaseAuthConfigured: boolean;
    };
  };
}

export function getSystemHealthReport(): SystemHealthReport {
  const aiStatus = getAIStatus();
  const imageStatus = getImageAIStatus();
  const jobsCache = getJobsSyncCacheSnapshot();

  const configuredImageProviders = imageStatus.providers
    .filter((p) => p.configured)
    .map((p) => p.name);

  const supabaseConfigured = Boolean(
    process.env.VITE_SUPABASE_URL &&
      process.env.VITE_SUPABASE_ANON_KEY &&
      !process.env.VITE_SUPABASE_URL.includes('your-project-id')
  );

  const firebaseAuthConfigured = Boolean(
    process.env.VITE_FIREBASE_API_KEY &&
      !process.env.VITE_FIREBASE_API_KEY.startsWith('AIzaSy...')
  );

  return {
    ok: true,
    status: 'healthy',
    checkedAt: new Date().toISOString(),
    services: {
      browserTools: {
        status: 'operational',
        mode: 'client-side',
      },
      aiText: {
        status: aiStatus.configured ? 'configured' : 'unconfigured',
        configured: aiStatus.configured,
        provider: aiStatus.provider,
      },
      aiImage: {
        status: imageStatus.configured ? 'configured' : 'local-fallback',
        configured: imageStatus.configured,
        configuredProviders: configuredImageProviders,
      },
      govtJobs: {
        status: jobsCache.cached ? 'cached' : 'standby',
        officialSourcesCount: OFFICIAL_JOB_SOURCES.length,
        lastSyncedAt: jobsCache.lastSyncedAt,
        verifiedCount: jobsCache.verifiedCount,
      },
      storage: {
        supabaseConfigured,
        firebaseAuthConfigured,
      },
    },
  };
}
