import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';
import { requestLogger } from './middleware/logger.js';
import { validateId } from './middleware/validateId.js';
import { requireAuth, requireRole, signToken, unauthorized } from './middleware/auth.js';
import { HttpError, route } from './http.js';
import { parseBookQuery } from './bookQuery.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

// --- Start-up checks (before listening) ---
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env (see .env.example).');
  process.exit(1);
}

const BCRYPT_COST = 12;
// Compared against when the email is unknown, so both failures take about the same time.
const DUMMY_HASH = await bcrypt.hash('dummy-password-for-timing', BCRYPT_COST);

const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags']; // NOT owner, NOT id
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const bodyOf = (req) => {
  if (!isPlainObject(req.body)) throw new HttpError(400, 'Request body must be a JSON object');
  return req.body;
};

async function assertAuthorExists(id) {
  if (typeof id !== 'string' || !mongoose.isObjectIdOrHexString(id)) {
    throw new HttpError(400, '"author" must be the id of an existing author');
  }
  if (!(await Author.exists({ _id: id }))) throw new HttpError(400, `Author "${id}" does not exist`);
}

const findOwnedBook = (req) =>
  Book.findOne({ _id: req.params.id, owner: req.user._id }).populate('author', 'name');

const app = express();
app.disable('x-powered-by');

// ---------- Middleware order (see README) ----------
app.use(requestLogger);
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));
app.use(express.json());

// ---------- Public routes ----------
app.post('/api/auth/register', route(async (req, res) => {
  const { email, password } = bodyOf(req); // any "role" or other field is ignored
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new HttpError(400, 'email and password must be strings');
  }
  if (password.length < 8) throw new HttpError(400, 'password must be at least 8 characters');
  if (Buffer.byteLength(password, 'utf8') > 72) throw new HttpError(400, 'password must be at most 72 bytes');

  const user = new User({ email, passwordHash: 'placeholder' });
  await user.validate(['email']); // cheap check before the slow hash
  user.passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  await user.save(); // duplicate email -> 11000 -> 409
  res.status(201).location(`/api/me`).json(user);
}));

app.post('/api/auth/login', route(async (req, res) => {
  const { email, password } = bodyOf(req);
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    throw new HttpError(400, 'email and password are required strings');
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) return unauthorized(res, 'Invalid email or password');
  res.json({ token: signToken(user), user });
}));

// ---------- Everything below needs a token (protected by PREFIX) ----------
for (const prefix of ['/api/me', '/api/books', '/api/authors', '/api/stats']) {
  app.use(prefix, requireAuth);
}

app.get('/api/me', (req, res) => res.json(req.user));

// ---------- Authors ----------
app.get('/api/authors', route(async (req, res) => {
  res.json(await Author.find().sort({ name: 1 }));
}));

app.get('/api/authors/:id', validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, 'Author not found');
  res.json(author);
}));

app.post('/api/authors', route(async (req, res) => {
  const { name, born } = bodyOf(req);
  const author = await Author.create({ name, born });
  res.status(201).location(`/api/authors/${author.id}`).json(author);
}));

app.patch('/api/authors/:id', requireRole('admin'), validateId, route(async (req, res) => {
  const body = bodyOf(req);
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, 'Author not found');
  for (const k of ['name', 'born']) if (body[k] !== undefined) author.set(k, body[k]);
  await author.save();
  res.json(author);
}));

app.delete('/api/authors/:id', requireRole('admin'), validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, 'Author not found');
  if (await Book.exists({ author: author._id })) { // books of ANY user
    throw new HttpError(409, 'This author still has books; delete or reassign them first');
  }
  await author.deleteOne();
  res.status(204).end();
}));

// ---------- Books (owner only) ----------
app.get('/api/books', route(async (req, res) => {
  const { filter, sort, limit, skip } = parseBookQuery(req.query, req.user._id);
  const [books, total] = await Promise.all([
    Book.find(filter).sort(sort).skip(skip).limit(limit).populate('author', 'name'),
    Book.countDocuments(filter),
  ]);
  res.set('X-Total-Count', String(total)).json(books);
}));

app.get('/api/books/:id', validateId, route(async (req, res) => {
  const book = await findOwnedBook(req);
  if (!book) throw new HttpError(404, 'Book not found');
  res.json(book);
}));

app.post('/api/books', route(async (req, res) => {
  const body = bodyOf(req);
  await assertAuthorExists(body.author);
  const data = Object.fromEntries(BOOK_FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
  const book = new Book({ ...data, owner: req.user._id }); // owner always from the token
  await book.save();
  await book.populate('author', 'name');
  res.status(201).location(`/api/books/${book.id}`).json(book);
}));

app.put('/api/books/:id', validateId, route(async (req, res) => {
  const body = bodyOf(req);
  const book = await findOwnedBook(req);
  if (!book) throw new HttpError(404, 'Book not found');
  await assertAuthorExists(body.author);
  book.set({
    title: body.title,
    author: body.author,
    year: body.year,
    genre: body.genre ?? 'other',
    read: body.read ?? false,
    rating: body.rating ?? null,
    tags: body.tags ?? [],
  });
  await book.save();
  await book.populate('author', 'name');
  res.json(book);
}));

app.patch('/api/books/:id', validateId, route(async (req, res) => {
  const body = bodyOf(req);
  const book = await findOwnedBook(req);
  if (!book) throw new HttpError(404, 'Book not found');
  if (body.author !== undefined) await assertAuthorExists(body.author);
  for (const k of BOOK_FIELDS) if (body[k] !== undefined) book.set(k, body[k]);
  await book.save(); // the merged book is validated as a whole
  await book.populate('author', 'name');
  res.json(book);
}));

app.delete('/api/books/:id', validateId, route(async (req, res) => {
  const deleted = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!deleted) throw new HttpError(404, 'Book not found');
  res.status(204).end();
}));

// ---------- Stats (caller's books only) ----------
app.get('/api/stats', route(async (req, res) => {
  const [result] = await Book.aggregate([
    { $match: { owner: req.user._id } },
    {
      $facet: {
        totals: [{
          $group: {
            _id: null,
            total: { $sum: 1 },
            read: { $sum: { $cond: ['$read', 1, 0] } },
            avg: { $avg: '$rating' }, // $avg ignores null
          },
        }],
        genres: [{ $group: { _id: '$genre', n: { $sum: 1 } } }],
      },
    },
  ]);
  const t = result.totals[0] ?? { total: 0, read: 0, avg: null };
  res.json({
    total: t.total,
    read: t.read,
    unread: t.total - t.read,
    averageRating: t.avg === null ? null : Math.round(t.avg * 100) / 100,
    byGenre: Object.fromEntries(result.genres.map((g) => [g._id, g.n])),
  });
}));

// ---------- 404 fallback and error handling ----------
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }
  if (err.status === 413) return res.status(413).json({ error: 'Request body too large' });
  console.error(err); // server log only
  res.status(500).json({ error: 'Something went wrong' });
});

// ---------- Connect, THEN listen ----------
try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.init(), Author.init()]);
  // syncIndexes also drops the old (author, title) unique index from Assignment 10,
  // which would otherwise forbid two users from owning the same book.
  await Book.syncIndexes();
} catch (err) {
  console.error(`Could not connect to MongoDB (is "docker compose up -d" running?): ${err.message}`);
  process.exit(1);
}
app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT} (CORS origin: ${CLIENT_ORIGIN})`));
