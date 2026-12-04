import { Router } from 'express';
import mongoose from 'mongoose';
import Playlist from '../models/Playlist.js';
import Song from '../models/Song.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

const router = Router();
router.use(protect);

router.param('id', (_req, _res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : next(new HttpError(400, 'Invalid playlist id'))
);

async function mine(req) {
  const playlist = await Playlist.findOne({ _id: req.params.id, owner: req.user._id });
  if (!playlist) throw new HttpError(404, 'Playlist not found');
  return playlist;
}

const withSongs = (query) =>
  query.populate({ path: 'songs', populate: { path: 'album', select: 'title cover' } });

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const playlists = await withSongs(Playlist.find({ owner: req.user._id }).sort({ updatedAt: -1 }));
    res.json({
      playlists: playlists.map((p) => ({
        _id: p._id,
        name: p.name,
        description: p.description,
        songCount: p.songs.filter(Boolean).length,
        covers: p.songs.filter(Boolean).slice(0, 4).map((s) => s.toJSON().coverUrl).filter(Boolean),
        songIds: p.songs.map((s) => String(s?._id || s)),
        updatedAt: p.updatedAt,
      })),
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const playlist = await Playlist.create({
      name: req.body.name,
      description: req.body.description || '',
      owner: req.user._id,
    });
    res.status(201).json({ playlist });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const playlist = await withSongs(Playlist.findOne({ _id: req.params.id, owner: req.user._id }));
    if (!playlist) throw new HttpError(404, 'Playlist not found');
    const obj = playlist.toObject();
    res.json({
      playlist: { ...obj, songs: playlist.songs.filter(Boolean).map((s) => s.toJSON()) },
    });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const playlist = await mine(req);
    if (req.body.name !== undefined) playlist.name = req.body.name;
    if (req.body.description !== undefined) playlist.description = req.body.description;
    await playlist.save();
    res.json({ playlist });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const playlist = await mine(req);
    await playlist.deleteOne();
    res.json({ message: 'Playlist deleted' });
  })
);

router.post(
  '/:id/songs',
  asyncHandler(async (req, res) => {
    const { songId } = req.body || {};
    if (!mongoose.isValidObjectId(songId)) throw new HttpError(400, 'A valid songId is required');
    if (!(await Song.exists({ _id: songId }))) throw new HttpError(404, 'Song not found');
    const playlist = await mine(req);
    const exists = playlist.songs.some((s) => String(s) === String(songId));
    if (exists) return res.json({ added: false, message: 'Already in this playlist' });
    playlist.songs.push(songId);
    await playlist.save();
    res.status(201).json({ added: true });
  })
);

router.delete(
  '/:id/songs/:songId',
  asyncHandler(async (req, res) => {
    const playlist = await mine(req);
    playlist.songs.pull(req.params.songId);
    await playlist.save();
    res.json({ message: 'Removed from playlist' });
  })
);

export default router;
