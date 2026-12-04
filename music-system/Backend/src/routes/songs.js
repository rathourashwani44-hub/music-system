import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import mongoose from 'mongoose';
import Song from '../models/Song.js';
import Album from '../models/Album.js';
import User from '../models/User.js';
import Playlist from '../models/Playlist.js';
import { protect, authorize, canManage } from '../middleware/auth.js';
import { uploadSongFiles, uploadCoverOnly, audioMimeFor } from '../middleware/upload.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';
import { AUDIO_DIR } from '../config/env.js';
import { readAudioMeta, removeAudio, removeCover, escapeRegex } from '../utils/media.js';

const router = Router();
router.use(protect);

const POPULATE_ALBUM = { path: 'album', select: 'title cover' };
const SORTS = {
  new: { createdAt: -1, _id: -1 },
  popular: { plays: -1, likes: -1, _id: -1 },
  title: { title: 1 },
};

router.param('id', (_req, _res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : next(new HttpError(400, 'Invalid song id'))
);


async function resolveAlbum({ albumId, albumTitle }, user, coverFile) {
  if (albumId) {
    if (!mongoose.isValidObjectId(albumId)) throw new HttpError(400, 'Invalid album id');
    const album = await Album.findById(albumId);
    if (!album) throw new HttpError(404, 'Album not found');
    if (!canManage(user, album)) throw new HttpError(403, 'You can only add songs to your own albums');
    return { album, coverUsedByAlbum: false };
  }
  const title = (albumTitle || '').trim();
  if (!title) return { album: null, coverUsedByAlbum: false };

  let album = await Album.findOne({ title, owner: user._id });
  if (album) return { album, coverUsedByAlbum: false };
  album = await Album.create({ title, owner: user._id, cover: coverFile?.filename || null });
  return { album, coverUsedByAlbum: Boolean(coverFile) };
}

/* ------------------------------ Collections ------------------------------ */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { q, genre, album, artist, sort = 'new', mine } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(60, Math.max(1, parseInt(req.query.limit) || 20));

    const filter = {};
    if (q && String(q).trim()) {
      const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
      filter.$or = [{ title: rx }, { artist: rx }, { genre: rx }];
    }
    if (genre) filter.genre = String(genre);
    if (artist) filter.artist = String(artist);
    if (album) {
      if (!mongoose.isValidObjectId(album)) throw new HttpError(400, 'Invalid album id');
      filter.album = album;
    }
    if (mine === 'true') filter.uploadedBy = req.user._id;

    const [songs, total] = await Promise.all([
      Song.find(filter)
        .sort(SORTS[sort] || SORTS.new)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate(POPULATE_ALBUM),
      Song.countDocuments(filter),
    ]);
    res.json({ songs, total, page, pages: Math.ceil(total / limit) || 1 });
  })
);

router.get(
  '/trending',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, parseInt(req.query.limit) || 6);
    const songs = await Song.find().sort({ plays: -1, likes: -1, createdAt: -1 }).limit(limit).populate(POPULATE_ALBUM);
    res.json({ songs });
  })
);

router.get(
  '/new',
  asyncHandler(async (req, res) => {
    const limit = Math.min(30, parseInt(req.query.limit) || 8);
    const songs = await Song.find().sort(SORTS.new).limit(limit).populate(POPULATE_ALBUM);
    res.json({ songs });
  })
);

router.get(
  '/genres',
  asyncHandler(async (_req, res) => {
    const genres = await Song.distinct('genre');
    res.json({ genres: genres.filter(Boolean).sort() });
  })
);


router.get(
  '/recommended',
  asyncHandler(async (req, res) => {
    const limit = Math.min(24, parseInt(req.query.limit) || 8);
    const liked = req.user.likedSongs;

    let preferred = [];
    if (liked.length) {
      const likedDocs = await Song.find({ _id: { $in: liked } }).select('genre');
      preferred = [...new Set(likedDocs.map((s) => s.genre))];
    }

    const pick = async (match, size) =>
      (await Song.aggregate([{ $match: match }, { $sample: { size } }, { $project: { _id: 1 } }])).map((d) => d._id);

    let ids = [];
    if (preferred.length) ids = await pick({ _id: { $nin: liked }, genre: { $in: preferred } }, limit);
    if (ids.length < limit) {
      const more = await pick({ _id: { $nin: [...liked, ...ids] } }, limit - ids.length);
      ids = ids.concat(more);
    }
    const songs = await Song.find({ _id: { $in: ids } }).populate(POPULATE_ALBUM);
    // keep the sampled (random) order
    songs.sort((a, b) => ids.findIndex((i) => i.equals(a._id)) - ids.findIndex((i) => i.equals(b._id)));
    res.json({ songs });
  })
);

router.get(
  '/liked',
  asyncHandler(async (req, res) => {
    const songs = await Song.find({ _id: { $in: req.user.likedSongs } }).populate(POPULATE_ALBUM);
    const order = req.user.likedSongs.map(String).reverse();
    songs.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)));
    res.json({ songs });
  })
);

router.get(
  '/recent',
  asyncHandler(async (req, res) => {
    const limit = Math.min(30, parseInt(req.query.limit) || 10);
    const user = await User.findById(req.user._id).populate({
      path: 'recent.song',
      populate: POPULATE_ALBUM,
    });
    const songs = user.recent
      .filter((r) => r.song)
      .slice(0, limit)
      .map((r) => ({ ...r.song.toJSON(), playedAt: r.playedAt }));
    res.json({ songs });
  })
);

/* ------------------------------- Single song ------------------------------ */

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const song = await Song.findById(req.params.id).populate(POPULATE_ALBUM);
    if (!song) throw new HttpError(404, 'Song not found');
    res.json({ song });
  })
);


router.get(
  '/:id/stream',
  asyncHandler(async (req, res) => {
    const song = await Song.findById(req.params.id).select('audio');
    if (!song) throw new HttpError(404, 'Song not found');
    const file = path.join(AUDIO_DIR, path.basename(song.audio.filename));
    if (!fs.existsSync(file)) throw new HttpError(404, 'Audio file is missing on the server');
    res.setHeader('Content-Type', song.audio.mimetype || audioMimeFor(file));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(file, { acceptRanges: true });
  })
);

router.post(
  '/:id/play',
  asyncHandler(async (req, res) => {
    const song = await Song.findByIdAndUpdate(req.params.id, { $inc: { plays: 1 } }, { new: true }).select('plays');
    if (!song) throw new HttpError(404, 'Song not found');
    await User.updateOne({ _id: req.user._id }, { $pull: { recent: { song: song._id } } });
    await User.updateOne(
      { _id: req.user._id },
      { $push: { recent: { $each: [{ song: song._id, playedAt: new Date() }], $position: 0, $slice: 30 } } }
    );
    res.json({ plays: song.plays });
  })
);

router.post(
  '/:id/like',
  asyncHandler(async (req, res) => {
    const song = await Song.findById(req.params.id).select('_id');
    if (!song) throw new HttpError(404, 'Song not found');

    const add = await User.updateOne(
      { _id: req.user._id, likedSongs: { $ne: song._id } },
      { $addToSet: { likedSongs: song._id } }
    );
    let liked = true;
    if (add.modifiedCount) {
      await Song.updateOne({ _id: song._id }, { $inc: { likes: 1 } });
    } else {
      await User.updateOne({ _id: req.user._id }, { $pull: { likedSongs: song._id } });
      await Song.updateOne({ _id: song._id, likes: { $gt: 0 } }, { $inc: { likes: -1 } });
      liked = false;
    }
    const fresh = await Song.findById(song._id).select('likes');
    res.json({ liked, likes: fresh.likes });
  })
);

/* ------------------------- Artist / admin management ---------------------- */

router.post(
  '/',
  authorize('artist', 'admin'),
  uploadSongFiles,
  asyncHandler(async (req, res) => {
    const audioFile = req.files?.audio?.[0];
    const coverFile = req.files?.cover?.[0];
    if (!audioFile) throw new HttpError(400, 'Please choose an audio file');

    const meta = await readAudioMeta(audioFile.path);
    const fallbackTitle = path.basename(audioFile.originalname, path.extname(audioFile.originalname));
    const title = (req.body.title || '').trim() || meta.title || fallbackTitle;
    const artist = (req.body.artist || '').trim() || meta.artist || req.user.username;

    const { album, coverUsedByAlbum } = await resolveAlbum(req.body, req.user, coverFile);

    const song = await Song.create({
      title,
      artist,
      genre: (req.body.genre || '').trim() || 'Music',
      album: album?._id || null,
      duration: meta.duration,
      audio: { filename: audioFile.filename, mimetype: audioMimeFor(audioFile.filename), size: audioFile.size },
      cover: coverFile && !coverUsedByAlbum ? coverFile.filename : null,
      uploadedBy: req.user._id,
    });
    await song.populate(POPULATE_ALBUM);
    res.status(201).json({ song });
  })
);

router.put(
  '/:id',
  authorize('artist', 'admin'),
  uploadCoverOnly,
  asyncHandler(async (req, res) => {
    const song = await Song.findById(req.params.id);
    if (!song) throw new HttpError(404, 'Song not found');
    if (!canManage(req.user, song)) throw new HttpError(403, 'You can only edit your own songs');

    const coverFile = req.files?.cover?.[0];
    const { title, artist, genre, albumId, albumTitle } = req.body;
    if (title !== undefined) song.title = title;
    if (artist !== undefined) song.artist = artist;
    if (genre !== undefined) song.genre = genre.trim() || 'Music';

    if (albumId !== undefined || albumTitle !== undefined) {
      if (!albumId && !(albumTitle || '').trim()) {
        song.album = null; 
      } else {
        const { album, coverUsedByAlbum } = await resolveAlbum({ albumId, albumTitle }, req.user, coverFile);
        song.album = album._id;
        if (coverUsedByAlbum) req.files.cover = []; 
      }
    }
    const songCover = req.files?.cover?.[0];
    let oldCover = null;
    if (songCover) {
      oldCover = song.cover;
      song.cover = songCover.filename;
    }
    await song.save();
    if (oldCover) await removeCover(oldCover);
    await song.populate(POPULATE_ALBUM);
    
    req.files = undefined;
    res.json({ song });
  })
);

router.delete(
  '/:id',
  authorize('artist', 'admin'),
  asyncHandler(async (req, res) => {
    const song = await Song.findById(req.params.id);
    if (!song) throw new HttpError(404, 'Song not found');
    if (!canManage(req.user, song)) throw new HttpError(403, 'You can only delete your own songs');

    await song.deleteOne();
    await Promise.all([
      User.updateMany({}, { $pull: { likedSongs: song._id, recent: { song: song._id } } }),
      Playlist.updateMany({ songs: song._id }, { $pull: { songs: song._id } }),
    ]);
    const shared = await Song.exists({ 'audio.filename': song.audio.filename });
    if (!shared) await removeAudio(song.audio.filename);
    if (song.cover) await removeCover(song.cover);
    res.json({ message: 'Song deleted' });
  })
);

export default router;
