import { Router } from 'express';
import mongoose from 'mongoose';
import Album from '../models/Album.js';
import Song from '../models/Song.js';
import { protect, authorize, canManage } from '../middleware/auth.js';
import { uploadCoverOnly } from '../middleware/upload.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';
import { removeCover, escapeRegex } from '../utils/media.js';

const router = Router();
router.use(protect);

router.param('id', (_req, _res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : next(new HttpError(400, 'Invalid album id'))
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.q) filter.title = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
    if (req.query.mine === 'true') filter.owner = req.user._id;
    const limit = Math.min(60, parseInt(req.query.limit) || 40);

    const albums = await Album.find(filter).sort({ createdAt: -1 }).limit(limit);
    const counts = await Song.aggregate([
      { $match: { album: { $in: albums.map((a) => a._id) } } },
      { $group: { _id: '$album', count: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    res.json({ albums: albums.map((a) => ({ ...a.toJSON(), songCount: map.get(String(a._id)) || 0 })) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const album = await Album.findById(req.params.id);
    if (!album) throw new HttpError(404, 'Album not found');
    const songs = await Song.find({ album: album._id }).sort({ createdAt: 1, title: 1 }).populate('album', 'title cover');
    res.json({ album, songs });
  })
);

router.post(
  '/',
  authorize('artist', 'admin'),
  uploadCoverOnly,
  asyncHandler(async (req, res) => {
    const title = (req.body.title || '').trim();
    if (!title) throw new HttpError(400, 'Album title is required');
    const album = await Album.create({
      title,
      description: req.body.description || '',
      owner: req.user._id,
      cover: req.files?.cover?.[0]?.filename || null,
    });
    req.files = undefined;
    res.status(201).json({ album });
  })
);

router.put(
  '/:id',
  authorize('artist', 'admin'),
  uploadCoverOnly,
  asyncHandler(async (req, res) => {
    const album = await Album.findById(req.params.id);
    if (!album) throw new HttpError(404, 'Album not found');
    if (!canManage(req.user, album)) throw new HttpError(403, 'You can only edit your own albums');

    if (req.body.title !== undefined) album.title = req.body.title;
    if (req.body.description !== undefined) album.description = req.body.description;
    let old = null;
    const cover = req.files?.cover?.[0];
    if (cover) {
      old = album.cover;
      album.cover = cover.filename;
    }
    await album.save();
    req.files = undefined;
    if (old) await removeCover(old);
    res.json({ album });
  })
);

router.delete(
  '/:id',
  authorize('artist', 'admin'),
  asyncHandler(async (req, res) => {
    const album = await Album.findById(req.params.id);
    if (!album) throw new HttpError(404, 'Album not found');
    if (!canManage(req.user, album)) throw new HttpError(403, 'You can only delete your own albums');
    if (await Song.exists({ album: album._id })) {
      throw new HttpError(400, 'Delete or move the songs in this album first');
    }
    await album.deleteOne();
    await removeCover(album.cover);
    res.json({ message: 'Album deleted' });
  })
);

export default router;
