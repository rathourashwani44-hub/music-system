import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { env } from './config/env.js';
import { sendStored } from './utils/gridfs.js';
import { connectDB } from './config/db.js';
import './middleware/upload.js'; 
import authRoutes from './routes/auth.js';
import songRoutes from './routes/songs.js';
import albumRoutes from './routes/albums.js';
import playlistRoutes from './routes/playlists.js';
import adminRoutes from './routes/admin.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

// Render (and Vercel) sit behind a reverse proxy: needed for rate-limit, secure cookies and real client IPs.
app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const isAllowedOrigin = (origin) =>
  env.clientOrigins.includes(origin) ||
  (env.allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin));

app.use(
  cors({
    origin: (origin, cb) => {
      // no Origin header = same-origin / curl / health checks
      if (!origin || isAllowedOrigin(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Range'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length'],
    maxAge: 86400,
  })
);
if (!env.isProd) app.use(morgan('dev'));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

app.get('/', (_req, res) => res.json({ name: 'music-system api', ok: true }));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/songs', songRoutes);
app.use('/api/albums', albumRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/admin', adminRoutes);

// Cover images: served from MongoDB GridFS (falls back to legacy files on disk)
app.get('/uploads/covers/:name', async (req, res, next) => {
  try {
    const ok = await sendStored(req, res, 'covers', req.params.name, {
      cacheControl: 'public, max-age=604800, immutable',
    });
    if (!ok) res.status(404).end();
  } catch (err) {
    next(err);
  }
});
app.use('/api', notFound);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../Frontend/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

connectDB()
  .then(() => app.listen(env.port, () => console.log(`API running on http://localhost:${env.port}`)))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
