import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import {
  getClientKeyFromHeaders,
  handleAccessClaim,
  handleAccessLogout,
  handleAccessStatus,
  handleAccessVerify,
} from './api/_lib/accessCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/access/status', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = handleAccessStatus(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.post('/api/access/claim', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientKey = getClientKeyFromHeaders(
      req.headers,
      req.ip || req.socket.remoteAddress
    );
    const result = handleAccessClaim(req.body?.code, clientKey);
    res.status(result.status).json(result.body);
  });

  app.post('/api/access/verify', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientKey = getClientKeyFromHeaders(
      req.headers,
      req.ip || req.socket.remoteAddress
    );
    const result = handleAccessVerify(req.body?.code, clientKey);
    res.status(result.status).json(result.body);
  });

  app.post('/api/access/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = handleAccessLogout(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
