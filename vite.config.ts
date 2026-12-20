import { defineConfig, type Plugin } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function aiDevServerPlugin(): Plugin {
  return {
    name: 'ai-dev-server-middleware',
    configureServer(server) {
      const env = loadEnv(server.config.mode || 'development', process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        const pathname = rawUrl.split('?')[0];

        if (pathname === '/api/feedback' && req.method === 'POST') {
          const { submitFeedback } = await import('./src/server/feedbackHandler');
          let bodyStr = '';
          req.on('data', (chunk) => { bodyStr += chunk; });
          req.on('end', async () => {
            try {
              const body = JSON.parse(bodyStr || '{}');
              const result = await submitFeedback(body, req.socket?.remoteAddress || 'local');
              res.statusCode = result.status;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result.body));
            } catch {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: 'Something went wrong. Please try again.' }));
            }
          });
          return;
        }

        if (pathname === '/api/ai/status' && req.method === 'GET') {
          const { getAIStatus } = await import('./src/server/aiHandler');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(getAIStatus()));
          return;
        }

        if (pathname === '/api/image/status' && req.method === 'GET') {
          const { getImageAIStatus } = await import('./src/server/imageHandler');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(getImageAIStatus()));
          return;
        }

        if (pathname === '/api/health' && req.method === 'GET') {
          const { getSystemHealthReport } = await import('./src/server/healthHandler');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(getSystemHealthReport()));
          return;
        }

        if (pathname === '/api/jobs' && req.method === 'GET') {
          try {
            const { syncOfficialGovtJobs } = await import('./src/server/jobsHandler');
            const forceRefresh = rawUrl.includes('refresh=1') || rawUrl.includes('refresh=true');
            const result = await syncOfficialGovtJobs({ forceRefresh });
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: err?.message || 'Failed to sync government jobs.',
                lastSyncedAt: new Date().toISOString(),
              })
            );
          }
          return;
        }

        if (pathname === '/api/image' && req.method === 'POST') {
          const { executeImageRequest, checkImageRateLimit } = await import('./src/server/imageHandler');
          const clientIp = req.socket?.remoteAddress || '127.0.0.1';

          if (!checkImageRateLimit(clientIp)) {
            res.statusCode = 429;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: 'Rate limit exceeded. Maximum 15 requests per minute allowed for image utilities.',
              })
            );
            return;
          }

          let bodyStr = '';
          req.on('data', (chunk) => {
            bodyStr += chunk;
          });
          req.on('end', async () => {
            try {
              const body = JSON.parse(bodyStr || '{}');
              const result = await executeImageRequest(body);
              res.statusCode =
                !result.ok && result.configured === false ? 503 : result.ok ? 200 : 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: err.message || 'Internal server error.' }));
            }
          });
          return;
        }

        if (pathname === '/api/ai' && req.method === 'POST') {
          const { executeAIRequest, checkRateLimit } = await import('./src/server/aiHandler');
          const clientIp = req.socket?.remoteAddress || '127.0.0.1';

          if (!checkRateLimit(clientIp)) {
            res.statusCode = 429;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: 'Rate limit exceeded. Maximum 20 requests per minute allowed.',
              })
            );
            return;
          }

          let bodyStr = '';
          req.on('data', (chunk) => {
            bodyStr += chunk;
          });
          req.on('end', async () => {
            try {
              const body = JSON.parse(bodyStr || '{}');
              const result = await executeAIRequest(body);
              res.statusCode =
                !result.ok && result.configured === false ? 503 : result.ok ? 200 : 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: err.message || 'Internal server error.' }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), aiDevServerPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          pdfLib: ['pdf-lib'],
          lucide: ['lucide-react'],
          qrcode: ['qrcode'],
        },
      },
    },
  },
});
