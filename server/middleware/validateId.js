import mongoose from 'mongoose';

export function validateId(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id: it must be a 24-character hexadecimal string' });
  }
  next();
}
