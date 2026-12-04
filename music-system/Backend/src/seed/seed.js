
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { AUDIO_DIR, COVER_DIR, SERVER_ROOT } from '../config/env.js';
import User from '../models/User.js';
import Album from '../models/Album.js';
import Song from '../models/Song.js';
import Playlist from '../models/Playlist.js';
import { audioMimeFor } from '../middleware/upload.js';
import { readAudioMeta } from '../utils/media.js';

const args = process.argv.slice(2);
const reset = args.includes('--reset');
const songsDir = path.resolve(args.find((a) => !a.startsWith('--')) || process.env.SONGS_DIR || path.join(SERVER_ROOT, '..', 'Song'));

const AUDIO_EXT = new Set(['.mp3', '.m4a']);
const COVER_NAMES = ['cover.jpg', 'cover.png', 'Folder.jpg', 'AlbumArtSmall.jpg'];

const cleanTitle = (file) =>
  path
    .basename(file, path.extname(file))
    .replace(/\(MP3_\d+K\)/gi, '')
    .replace(/\s+\(\d+\)$/, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const saneTag = (v) => (v && v.length <= 60 && !/(https?:|www\.|\.com|\.in\b)/i.test(v) ? v.trim() : null);

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function* walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  yield { dir, entries };
  for (const e of entries) if (e.isDirectory()) yield* walk(path.join(dir, e.name));
}

async function ensureUser({ username, email, password, role }) {
  let user = await User.findOne({ email });
  if (!user) user = await User.create({ username, email, password, role });
  return user;
}

async function main() {
  if (!(await exists(songsDir))) {
    console.error(`Song folder not found: ${songsDir}\nUsage: npm run seed -- "/path/to/Song"`);
    process.exit(1);
  }
  await connectDB();
  await fs.mkdir(AUDIO_DIR, { recursive: true });
  await fs.mkdir(COVER_DIR, { recursive: true });

  if (reset) {
    console.log('Resetting songs, albums and playlists...');
    await Promise.all([Song.deleteMany({}), Album.deleteMany({}), Playlist.deleteMany({})]);
    await User.updateMany({}, { $set: { likedSongs: [], recent: [] } });
    await fs.rm(AUDIO_DIR, { recursive: true, force: true });
    await fs.rm(COVER_DIR, { recursive: true, force: true });
    await fs.mkdir(AUDIO_DIR, { recursive: true });
    await fs.mkdir(COVER_DIR, { recursive: true });
  }

  const admin = await ensureUser({
    username: 'admin',
    email: process.env.ADMIN_EMAIL || 'admin@music.com',
    password: process.env.ADMIN_PASSWORD || 'Admin@123',
    role: 'admin',
  });
  await ensureUser({ username: 'artist_demo', email: 'artist@music.com', password: 'Artist@123', role: 'artist' });
  await ensureUser({ username: 'listener_demo', email: 'user@music.com', password: 'User@1234', role: 'user' });

  let albumCount = 0;
  let songCount = 0;
  let skipped = 0;

  for await (const { dir, entries } of walk(songsDir)) {
    const audioFiles = entries.filter((e) => e.isFile() && AUDIO_EXT.has(path.extname(e.name).toLowerCase()));
    if (!audioFiles.length) continue;

    const folder = path.relative(songsDir, dir).split(path.sep).join('/') || '.';
    let title = folder === '.' ? 'Singles' : path.basename(dir);
    let description = '';
    if (await exists(path.join(dir, 'info.json'))) {
      try {
        const info = JSON.parse(await fs.readFile(path.join(dir, 'info.json'), 'utf8'));
        title = info.title || title;
        description = info.description || '';
      } catch {
        
      }
    }

    let album = await Album.findOne({ sourceFolder: folder });
    if (!album) {
      let coverName = null;
      const coverSrc = COVER_NAMES.map((n) => path.join(dir, n));
      for (const c of coverSrc) {
        if (await exists(c)) {
          coverName = `${crypto.randomUUID()}${path.extname(c).toLowerCase()}`;
          await fs.copyFile(c, path.join(COVER_DIR, coverName));
          break;
        }
      }
      album = await Album.create({ title, description, cover: coverName, owner: admin._id, sourceFolder: folder });
      albumCount++;
    }

    for (const f of audioFiles) {
      const sourcePath = `${folder}/${f.name}`;
      if (await Song.exists({ sourcePath })) {
        skipped++;
        continue;
      }
      const ext = path.extname(f.name).toLowerCase();
      const stored = `${crypto.randomUUID()}${ext}`;
      const dest = path.join(AUDIO_DIR, stored);
      await fs.copyFile(path.join(dir, f.name), dest);
      const meta = await readAudioMeta(dest);
      const stat = await fs.stat(dest);

      await Song.create({
        title: cleanTitle(f.name),
        artist: saneTag(meta.artist) || album.title,
        genre: album.title.slice(0, 40),
        album: album._id,
        duration: meta.duration,
        audio: { filename: stored, mimetype: audioMimeFor(stored), size: stat.size },
        uploadedBy: admin._id,
        sourcePath,
      });
      songCount++;
      process.stdout.write(`\r  imported ${songCount} songs...`);
    }
  }

  console.log(`\nDone. ${albumCount} new albums, ${songCount} new songs, ${skipped} already imported.`);
  console.log('\nLogin accounts (change these passwords!):');
  console.log(`  admin    ${admin.email} / ${process.env.ADMIN_PASSWORD || 'Admin@123'}`);
  console.log('  artist   artist@music.com / Artist@123');
  console.log('  listener user@music.com / User@1234');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
