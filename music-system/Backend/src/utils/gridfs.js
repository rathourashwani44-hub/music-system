// File storage in MongoDB GridFS.
// Render's disk is ephemeral (wiped on every deploy / restart), so uploads must live in a database
// or object store. GridFS uses the MongoDB Atlas cluster you already have – no extra service needed.
import mongoose from 'mongoose';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { AUDIO_DIR, COVER_DIR } from '../config/env.js';

const BUCKETS = { audio: 'audio', covers: 'covers' };
const bucketCache = new Map();

export function getBucket(name) {
  if (!bucketCache.has(name)) {
    bucketCache.set(name, new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKETS[name] }));
  }
  return bucketCache.get(name);
}

export async function saveToGridFS(bucketName, filePath, filename, contentType) {
  const up = getBucket(bucketName).openUploadStream(filename, { metadata: { contentType } });
  await pipeline(fs.createReadStream(filePath), up);
  return up.id;
}

export async function findStored(bucketName, filename) {
  const files = await getBucket(bucketName).find({ filename: path.basename(filename) }).limit(1).toArray();
  return files[0] || null;
}

export async function deleteStored(bucketName, filename) {
  if (!filename) return;
  const base = path.basename(filename);
  try {
    const files = await getBucket(bucketName).find({ filename: base }).toArray();
    await Promise.all(files.map((f) => getBucket(bucketName).delete(f._id).catch(() => {})));
  } catch {
    /* ignore */
  }
  // legacy disk copy
  const dir = bucketName === 'audio' ? AUDIO_DIR : COVER_DIR;
  await fsp.unlink(path.join(dir, base)).catch(() => {});
}

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
};

/**
 * Stream a stored file to the response with full HTTP Range support
 * (iOS Safari refuses to play audio without Range support).
 * Returns false when the file does not exist anywhere.
 */
export async function sendStored(req, res, bucketName, filename, { contentType, cacheControl } = {}) {
  const base = path.basename(filename || '');
  if (!base) return false;
  const ext = path.extname(base).toLowerCase();

  const doc = await findStored(bucketName, base);
  if (!doc) {
    // legacy disk fallback
    const dir = bucketName === 'audio' ? AUDIO_DIR : COVER_DIR;
    const file = path.join(dir, base);
    if (!fs.existsSync(file)) return false;
    if (contentType || MIME_BY_EXT[ext]) res.setHeader('Content-Type', contentType || MIME_BY_EXT[ext]);
    if (cacheControl) res.setHeader('Cache-Control', cacheControl);
    res.sendFile(file, { acceptRanges: true });
    return true;
  }

  const size = doc.length;
  const type = contentType || doc.metadata?.contentType || MIME_BY_EXT[ext] || 'application/octet-stream';
  res.setHeader('Content-Type', type);
  res.setHeader('Accept-Ranges', 'bytes');
  if (cacheControl) res.setHeader('Cache-Control', cacheControl);

  let start = 0;
  let end = size - 1;
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m || (m[1] === '' && m[2] === '')) {
      res.status(416).setHeader('Content-Range', `bytes */${size}`);
      res.end();
      return true;
    }
    if (m[1] === '') {
      start = Math.max(0, size - Number(m[2]));
    } else {
      start = Number(m[1]);
      if (m[2] !== '') end = Math.min(end, Number(m[2]));
    }
    if (start > end || start >= size) {
      res.status(416).setHeader('Content-Range', `bytes */${size}`);
      res.end();
      return true;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  }

  res.setHeader('Content-Length', end - start + 1);
  if (req.method === 'HEAD' || size === 0) {
    res.end();
    return true;
  }
  const stream = getBucket(bucketName).openDownloadStream(doc._id, { start, end: end + 1 });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
  return true;
}
