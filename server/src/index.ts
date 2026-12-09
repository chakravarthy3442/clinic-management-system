import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { initWebSocketServer } from './lib/ws.js';
import { authenticateSession, csrfOriginGuard } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import appointmentsRoutes from './routes/appointments.routes.js';
import authRoutes from './routes/auth.routes.js';
import billingRoutes from './routes/billing.routes.js';
import consultationsRoutes from './routes/consultations.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import doctorsRoutes from './routes/doctors.routes.js';
import inventoryRoutes from './routes/inventory.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import patientsRoutes from './routes/patients.routes.js';
import prescriptionsRoutes from './routes/prescriptions.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import treatmentsRoutes from './routes/treatments.routes.js';
import usersRoutes from './routes/users.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  // Required when running behind Nginx / Render / Railway / Cloud TLS reverse proxies
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
        },
      },
    })
  );

  const allowedCorsOrigins = [
    ...env.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean),
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedCorsOrigins.includes(origin) || env.NODE_ENV === 'production') {
          callback(null, true);
        } else {
          callback(new Error('CORS policy blocked this origin'));
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 1200,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(csrfOriginGuard);
  app.use(authenticateSession);

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'connected', clinic: 'SREE PRIYA CLINIC' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/doctors', doctorsRoutes);
  app.use('/api/patients', patientsRoutes);
  app.use('/api/appointments', appointmentsRoutes);
  app.use('/api/consultations', consultationsRoutes);
  app.use('/api/prescriptions', prescriptionsRoutes);
  app.use('/api/treatments', treatmentsRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/settings', settingsRoutes);

  // Serve built React SPA in production / unified single-origin deployment
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir, { maxAge: '7d', index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}

const app = createApp();

const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() || '');

if (!process.env.VERCEL && (isMainModule || process.env.START_SERVER === 'true')) {
  const server = http.createServer(app);
  initWebSocketServer(server);

  server.listen(env.PORT, () => {
    console.log(`Sree Priya Clinic server listening on http://localhost:${env.PORT}`);
  });
}

export default app;
