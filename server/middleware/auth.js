import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
}

export function unauthorized(res, message = 'Authentication required') {
  res.set('WWW-Authenticate', 'Bearer');
  return res.status(401).json({ error: message });
}

export async function requireAuth(req, res, next) {
  try {
    const [scheme, token, ...rest] = (req.get('Authorization') || '').split(' ');
    if (scheme !== 'Bearer' || !token || rest.length) return unauthorized(res);

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err) {
      // TokenExpiredError and NotBeforeError extend JsonWebTokenError: all are the client's fault.
      if (err instanceof jwt.JsonWebTokenError) return unauthorized(res);
      throw err;
    }
    if (!mongoose.isObjectIdOrHexString(payload.sub)) return unauthorized(res);

    const user = await User.findById(payload.sub); // a DB failure here must become a 500
    if (!user) return unauthorized(res);
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

// Returns a middleware. Must run after requireAuth.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    next();
  };
}
