import dotenv from 'dotenv';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '../..');

// "music-system-three.vercel.app/" -> "https://music-system-three.vercel.app"
const normalizeOrigin = (o) => {
  let s = String(o || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `${/^localhost|^127\./.test(s) ? 'http' : 'https'}://${s}`;
  return s;
};

const clientOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresDays: Number(process.env.JWT_EXPIRES_DAYS) || 7,
  clientOrigins,
  // Allow Vercel preview deployments (https://xxx.vercel.app) when set to "true"
  allowVercelPreviews: process.env.ALLOW_VERCEL_PREVIEWS === 'true',
  // Frontend on another domain (Vercel) than the API (Render) => cookie must be SameSite=None; Secure
  crossSiteCookies: clientOrigins.some((o) => o.startsWith('https://')),
  maxAudioMb: Number(process.env.MAX_AUDIO_MB) || 80,
  maxCoverMb: Number(process.env.MAX_COVER_MB) || 10,
  isProd: process.env.NODE_ENV === 'production',
  // Legacy on-disk uploads (seeded songs). New uploads go to MongoDB GridFS so they survive Render restarts.
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.join(SERVER_ROOT, 'uploads'),
  tmpDir: path.join(os.tmpdir(), 'music-system-uploads'),
};

export const AUDIO_DIR = path.join(env.uploadDir, 'audio');
export const COVER_DIR = path.join(env.uploadDir, 'covers');

if (!env.mongoUri) {
  console.error('MONGO_URI is not set. Add it in your Render environment variables.');
  process.exit(1);
}
if (!env.jwtSecret) {
  console.error('JWT_SECRET is not set. Add a long random string in your Render environment variables.');
  process.exit(1);
}
