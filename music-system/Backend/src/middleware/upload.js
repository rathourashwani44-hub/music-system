import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { AUDIO_DIR, COVER_DIR, env } from '../config/env.js';
import { HttpError } from '../utils/asyncHandler.js';

fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(COVER_DIR, { recursive: true });

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.aac', '.wav', '.ogg', '.flac', '.opus']);
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const AUDIO_MIME = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.flac': 'audio/flac',
};
export const audioMimeFor = (name) => AUDIO_MIME[path.extname(name).toLowerCase()] || 'audio/mpeg';

const storage = multer.diskStorage({
  destination: (_req, file, cb) => cb(null, file.fieldname === 'audio' ? AUDIO_DIR : COVER_DIR),
  filename: (_req, file, cb) =>
    cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (file.fieldname === 'audio') {
    return AUDIO_EXT.has(ext)
      ? cb(null, true)
      : cb(new HttpError(400, 'Audio must be mp3, m4a, aac, wav, ogg, opus or flac'));
  }
  if (file.fieldname === 'cover') {
    return IMAGE_EXT.has(ext)
      ? cb(null, true)
      : cb(new HttpError(400, 'Cover must be a jpg, png or webp image'));
  }
  cb(new HttpError(400, `Unexpected file field "${file.fieldname}"`));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.maxAudioMb * 1024 * 1024, files: 2 },
});

export const uploadSongFiles = upload.fields([
  { name: 'audio', maxCount: 1 },
  { name: 'cover', maxCount: 1 },
]);
export const uploadCoverOnly = upload.fields([{ name: 'cover', maxCount: 1 }]);
