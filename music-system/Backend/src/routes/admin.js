import { Router } from 'express';
import mongoose from 'mongoose';
import User, { ROLES } from '../models/User.js';
import Song from '../models/Song.js';
import Album from '../models/Album.js';
import Playlist from '../models/Playlist.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/media.js';

const router = Router();
router.use(protect, authorize('admin'));

router.param('id', (_req, _res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : next(new HttpError(400, 'Invalid user id'))
);

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [users, artists, admins, songs, albums, playlists, plays] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ role: 'artist' }),
      User.countDocuments({ role: 'admin' }),
      Song.countDocuments(),
      Album.countDocuments(),
      Playlist.countDocuments(),
      Song.aggregate([{ $group: { _id: null, total: { $sum: '$plays' } } }]),
    ]);
    res.json({ stats: { users, artists, admins, songs, albums, playlists, plays: plays[0]?.total || 0 } });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      filter.$or = [{ username: rx }, { email: rx }];
    }
    if (req.query.role && ROLES.includes(req.query.role)) filter.role = req.query.role;
    const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
    res.json({ users: users.map((u) => u.toPublic()) });
  })
);

router.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'User not found');
    const isSelf = String(user._id) === String(req.user._id);
    const { role, isActive } = req.body || {};

    if (role !== undefined) {
      if (!ROLES.includes(role)) throw new HttpError(400, `Role must be one of: ${ROLES.join(', ')}`);
      if (isSelf && role !== 'admin') throw new HttpError(400, 'You cannot remove your own admin role');
      user.role = role;
    }
    if (isActive !== undefined) {
      if (isSelf && !isActive) throw new HttpError(400, 'You cannot deactivate your own account');
      user.isActive = Boolean(isActive);
    }
    await user.save();
    res.json({ user: user.toPublic() });
  })
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'User not found');
    if (String(user._id) === String(req.user._id)) throw new HttpError(400, 'You cannot delete your own account');
    await Promise.all([
      Playlist.deleteMany({ owner: user._id }),
      
      Song.updateMany({ uploadedBy: user._id }, { $set: { uploadedBy: null } }),
      Album.updateMany({ owner: user._id }, { $set: { owner: null } }),
    ]);
    await user.deleteOne();
    res.json({ message: 'User deleted' });
  })
);

export default router;
