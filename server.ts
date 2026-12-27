import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chatHandler from './api/chat.ts';
import healthHandler from './api/health.ts';
import inspectMaterialHandler from './api/ai/inspect-material.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env files if present without overriding platform-injected secrets
for (const envFile of ['.env', '.env.local', '.env.production']) {
  const fullPath = path.resolve(__dirname, envFile);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath, override: false });
  }
}

async function startServer() {
  const app = express();
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
  const PORT = envPort && envPort !== nginxPort ? envPort : defaultAppPort;

  // Respect X-Forwarded-For from Cloud Run / reverse proxies so rate limiting uses client IP
  app.set('trust proxy', 1);

  // Parse JSON request bodies (supports compressed base64 images up to 15MB)
  app.use(express.json({ limit: '15mb' }));

  // Prevent browser /favicon.ico 404s
  app.get('/favicon.ico', (_req: Request, res: Response) => {
    res.status(204).end();
  });

  // Health check endpoint (shared with Vercel api/health.ts)
  app.get('/api/health', (req: Request, res: Response) => {
    return healthHandler(req, res);
  });

  // Primary AI chat endpoint (plus /api/ai/chatbot alias for backward compatibility)
  // Rate limiting and input validation live inside the shared handler so Vercel and Express behave identically
  app.all('/api/chat', (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(chatHandler(req, res)).catch(next);
  });

  app.all('/api/ai/chatbot', (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(chatHandler(req, res)).catch(next);
  });

  app.all('/api/ai/inspect-material', (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(inspectMaterialHandler(req, res)).catch(next);
  });

  // Catch-all for unknown /api/* routes so they always return JSON (never SPA HTML)
  app.all('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // JSON error handler for /api/* middleware errors (avoid 403/502/503/504 which nginx replaces with HTML)
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (req.originalUrl?.startsWith('/api/')) {
      if (res.headersSent) {
        return res.end();
      }
      let statusCode = Number(err?.status || err?.statusCode) || 500;
      if (statusCode === 403) statusCode = 401;
      if (statusCode === 502 || statusCode === 503 || statusCode === 504) statusCode = 429;
      return res.status(statusCode).json({
        error: err?.message || 'Internal API server error',
      });
    }
    return next(err);
  });

  const distPath = path.resolve(__dirname, 'dist');
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    // Start Vite middleware initialization immediately, but do not block port 3000 binding
    // so /api/* requests never hit a 502 proxy HTML page during server boot/restart.
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: false,
            ws: false,
          },
          appType: 'spa',
        })
      )
      .catch((viteErr) => {
        if (fs.existsSync(distPath)) {
          return null;
        }
        throw viteErr;
      });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        if (vite) {
          // Vite 8 injects /@vite/client and connects to ws://host:24678 even when hmr/ws are false
          // in middlewareMode. Disable the WebSocket connect call while preserving all client exports.
          if (req.path === '/@vite/client') {
            const result = await vite.transformRequest('/@vite/client');
            if (result?.code) {
              const patchedCode = result.code
                .replace(
                  /transport\.connect\(\s*createHMRHandler\(handleMessage\)\s*\);?/,
                  '/* HMR WebSocket disabled */'
                )
                .replace(/wsTransport\.send\(data\);?/, '/* no-op when HMR WebSocket is disabled */');
              res.status(200).setHeader('Content-Type', 'application/javascript; charset=utf-8');
              res.setHeader('Cache-Control', 'no-cache');
              return res.end(patchedCode);
            }
          }
          return vite.middlewares(req, res, next);
        }
        return next();
      } catch (err) {
        return next(err);
      }
    });

    // Static fallback if Vite was unavailable and dist exists
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (fs.existsSync(distPath)) {
        return express.static(distPath)(req, res, () => {
          res.sendFile(path.join(distPath, 'index.html'));
        });
      }
      return next();
    });
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MatLink server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
