import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleCreateRazorpayOrder,
  handleVerifyRazorpayPayment,
} from './api/razorpay/_shared.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.post('/api/razorpay/create-order', async (req, res) => {
    const result = await handleCreateRazorpayOrder(req.body, process.env);
    res.status(result.status).json(result.body);
  });

  app.post('/api/razorpay/verify-payment', (req, res) => {
    const result = handleVerifyRazorpayPayment(req.body, process.env);
    res.status(result.status).json(result.body);
  });

  app.all('/api/razorpay/create-order', (_req, res) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  });

  app.all('/api/razorpay/verify-payment', (_req, res) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ verified: false, error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SKAUNS server listening on http://localhost:${PORT}`);
  });
}

void startServer();
