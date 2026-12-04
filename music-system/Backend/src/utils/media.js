import fs from 'node:fs/promises';
import path from 'node:path';
import { parseFile } from 'music-metadata';
import { AUDIO_DIR, COVER_DIR } from '../config/env.js';

export async function removeFile(dir, filename) {
  if (!filename) return;
  try {
    await fs.unlink(path.join(dir, path.basename(filename)));
  } catch {
   
  }
}
export const removeAudio = (f) => removeFile(AUDIO_DIR, f);
export const removeCover = (f) => removeFile(COVER_DIR, f);

export async function cleanupUploaded(files) {
  if (!files) return;
  const all = Object.values(files).flat();
  await Promise.all(all.map((f) => fs.unlink(f.path).catch(() => {})));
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
