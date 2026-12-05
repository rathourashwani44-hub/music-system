import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '../..');

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mmongodb+srv://rathourashwani44_music-system:kUOotyEoxxFNUxjF@ashwinrathour12345.af8zhym.mongodb.net/music-system',
  jwtSecret: process.env.JWT_SECRET || 'a925a7d841823c844e86bfddfc6b7d47e98a48ef5f5fb714cfc0fde265936abe6cbb28cc084e13b1ab0b130d092c24ea8cc06e143cb761345982db9395ff7b48',
  jwtExpiresDays: Number(process.env.JWT_EXPIRES_DAYS) || 7,
  clientOrigin: process.env.CLIENT_ORIGIN || 'music-system-three.vercel.app',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  maxAudioMb: Number(process.env.MAX_AUDIO_MB) || 80,
  isProd: process.env.NODE_ENV === 'production',
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.join(SERVER_ROOT, 'uploads'),
};

export const AUDIO_DIR = path.join(env.uploadDir, 'audio');
export const COVER_DIR = path.join(env.uploadDir, 'covers');

if (env.isProd && env.jwtSecret === 'dev-only-secret-change-me') {
  console.warn('WARNING: set a strong JWT_SECRET in production.');
}

