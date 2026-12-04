import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: `${env.jwtExpiresDays}d`,
  });
}


export function setAuthCookie(res, token) {
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'none',
    secure: true,
    maxAge: env.jwtExpiresDays * 24 * 60 * 60 * 1000,
    path: '/',
  });
}


export const clearAuthCookie = (res) =>
  res.clearCookie('token', { httpOnly: true, sameSite: 'lax', secure: env.cookieSecure });


export const protect = asyncHandler(async (req, _res, next) => {
  let token = req.cookies?.token;
  const header = req.headers.authorization;
  if (!token && header?.startsWith('Bearer ')) token = header.slice(7);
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
