import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: `${env.jwtExpiresDays}d`,
  });
}


const cookieOpts = () => ({
  httpOnly: true,
  // Vercel (frontend) -> Render (API) is cross-site, so the cookie needs SameSite=None; Secure.
  sameSite: env.crossSiteCookies ? 'none' : 'lax',
  secure: env.crossSiteCookies,
  path: '/',
});

export function setAuthCookie(res, token) {
  res.cookie('token', token, { ...cookieOpts(), maxAge: env.jwtExpiresDays * 24 * 60 * 60 * 1000 });
}

export const clearAuthCookie = (res) => res.clearCookie('token', cookieOpts());

// Many mobile browsers (iOS Safari, Chrome on Android with tracking protection) block third-party
// cookies, so the frontend also sends the JWT as a Bearer header. <audio> tags cannot set headers,
// so the stream endpoint (only) accepts it as ?token=.
const isStreamRequest = (req) => req.method === 'GET' && /\/stream$/.test(req.originalUrl.split('?')[0]);

export const protect = asyncHandler(async (req, _res, next) => {
  let token;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) token = header.slice(7);
  if (!token && isStreamRequest(req) && req.query.token) token = String(req.query.token);
  if (!token) token = req.cookies?.token;
  if (!token) throw new HttpError(401, 'Please log in to continue');

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again');
  }


  const user = await User.findById(decoded.id);
  if (!user) throw new HttpError(401, 'This account no longer exists');
  if (!user.isActive) throw new HttpError(403, 'This account has been deactivated');
  req.user = user;
  next();
});


export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have permission to do that'));
    }
    next();
  };

export const canManage = (user, doc) =>
  user.role === 'admin' || (doc.uploadedBy && String(doc.uploadedBy) === String(user._id)) ||
  (doc.owner && String(doc.owner) === String(user._id));
