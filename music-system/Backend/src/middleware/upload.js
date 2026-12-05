import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { AUDIO_DIR, COVER_DIR, env } from '../config/env.js';
import { HttpError, asyncHandler } from '../utils/asyncHandler.js';
import { saveToGridFS, deleteStored } from '../utils/gridfs.js';
import { readAudioMeta } from '../utils/media.js';

// Legacy folders (seeded files) + temp folder for in-flight uploads
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(COVER_DIR, { recursive: true });
fs.mkdirSync(env.tmpDir, { recursive: true });

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.aac', '.wav', '.ogg', '.flac', '.opus', '.mp4']);
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const AUDIO_MIME = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.flac': 'audio/flac',
};
const IMAGE_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

export const audioMimeFor = (name) => AUDIO_MIME[path.extname(name).toLowerCase()] || 'audio/mpeg';

// Files first land in the OS temp dir, then get moved into MongoDB GridFS (see persistUploads).
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.tmpDir),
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
      : cb(new HttpError(400, 'Cover must be a jpg, png or webp image (HEIC photos are not supported)'));
  }
  cb(new HttpError(400, `Unexpected file field "${file.fieldname}"`));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.maxAudioMb * 1024 * 1024, files: 2 },
});

/**
 * Runs after multer: reads audio metadata, copies every uploaded file into GridFS and
 * removes the temp file. Afterwards `file.filename` is the permanent name used in the database.
 */
const persistUploads = asyncHandler(async (req, _res, next) => {
  const all = Object.values(req.files || {}).flat();
  for (const f of all) {
    const ext = path.extname(f.filename).toLowerCase();
    if (f.fieldname === 'cover' && f.size > env.maxCoverMb * 1024 * 1024) {
      throw new HttpError(400, `Cover image is too large (max ${env.maxCoverMb} MB)`);
    }
    if (f.fieldname === 'audio') f.meta = await readAudioMeta(f.path);
    const bucket = f.fieldname === 'audio' ? 'audio' : 'covers';
    const type = f.fieldname === 'audio' ? audioMimeFor(f.filename) : IMAGE_MIME[ext] || f.mimetype;
    await saveToGridFS(bucket, f.path, f.filename, type);
    f.stored = bucket; // lets the error handler roll back if a later step fails
    fs.promises.unlink(f.path).catch(() => {});
  }
  next();
});

const withPersist = (mw) => [mw, persistUploads];

export const uploadSongFiles = withPersist(
  upload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
  ])
);
export const uploadCoverOnly = withPersist(upload.fields([{ name: 'cover', maxCount: 1 }]));

export { deleteStored };
