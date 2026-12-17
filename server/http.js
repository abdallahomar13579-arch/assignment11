import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// The ONE place where errors become HTTP answers. Unknown errors go to the 500 handler.
export function handleDbError(err, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: Object.values(err.errors).map((e) => e.message),
    });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `Invalid value for "${err.path}"` });
  }
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern ?? {});
    const error = fields.includes('email')
      ? 'This email is already registered'
      : fields.includes('name')
        ? 'An author with this name already exists'
        : 'You already have a book with this title and author';
    return res.status(409).json({ error });
  }
  return next(err);
}

// Wraps an async handler so every thrown error goes through handleDbError.
export const route = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    handleDbError(err, res, next);
  }
};
