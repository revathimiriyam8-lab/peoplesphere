import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { attachUser, csrfGuard } from './server/auth.ts';
import { initializeStore } from './server/storage.ts';
import { authRouter } from './server/routes/authRoutes.ts';
import { hrRouter } from './server/routes/hrRoutes.ts';

async function startServer(): Promise<void> {
  initializeStore();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(attachUser);
  app.use('/api', csrfGuard);
  app.use('/api/auth', authRouter);
  app.use('/api', hrRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`PeopleSphere server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PeopleSphere server:', err);
  process.exit(1);
});
// Blueprint PR #027: verified module slice
// Blueprint PR #028: verified module slice
