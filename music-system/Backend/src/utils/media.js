import fs from 'node:fs/promises';
import { parseFile } from 'music-metadata';
import { deleteStored } from './gridfs.js';

export const removeAudio = (f) => deleteStored('audio', f);
export const removeCover = (f) => deleteStored('covers', f);

// Roll back anything uploaded in a request that ended with an error.
export async function cleanupUploaded(files) {
  if (!files) return;
  const all = Object.values(files).flat();
  await Promise.all(
    all.map(async (f) => {
      if (f.path) await fs.unlink(f.path).catch(() => {});
      if (f.stored) await deleteStored(f.stored, f.filename);
    })
  );
}

export async function readAudioMeta(filePath) {
  try {
    const m = await parseFile(filePath, { duration: true });
    return {
      duration: Math.round(m.format.duration || 0),
      title: m.common.title || null,
      artist: m.common.artist || null,
    };
  } catch {
    return { duration: 0, title: null, artist: null };
  }
}

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
