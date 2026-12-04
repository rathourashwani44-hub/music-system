import { Router } from 'express';
import User from '../models/User.js';
import { protect, signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

const router = Router();


const SELF_SERVE_ROLES = ['user', 'artist'];

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, username, password, role = 'user', acceptTerms } = req.body || {};
    if (!email || !username || !password) throw new HttpError(400, 'Email, username and password are required');
    if (String(password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (acceptTerms !== true) throw new HttpError(400, 'You must accept the terms and conditions');
    if (!SELF_SERVE_ROLES.includes(role)) throw new HttpError(400, 'Role must be "user" or "artist"');

    const user = await User.create({ email, username, password: String(password), role });
    setAuthCookie(res, signToken(user));
    res.status(201).json({ user: user.toPublic(), token: signToken(user) });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) throw new HttpError(400, 'Email and password are required');

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  
    if (!user || !(await user.comparePassword(String(password)))) {
      throw new HttpError(401, 'Incorrect email or password');
    }
    if (!user.isActive) throw new HttpError(403, 'This account has been deactivated');

    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({ user: user.toPublic(), token });
  })
);

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});

router.get('/me', protect, (req, res) => res.json({ user: req.user.toPublic() }));

export default router;
