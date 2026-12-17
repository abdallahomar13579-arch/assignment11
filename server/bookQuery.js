import mongoose from 'mongoose';
import { GENRES } from './models/Book.js';
import { HttpError } from './http.js';

const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function parseBookQuery(q, ownerId) {
  const get = (name) => {
    const v = q[name];
    if (v === undefined) return undefined;
    if (typeof v !== 'string') throw new HttpError(400, `Query parameter "${name}" must be given exactly once`);
    return v;
  };
  const bad = (msg) => new HttpError(400, msg);
  const filter = { owner: ownerId }; // EVERY book query includes the owner

  const genre = get('genre');
  if (genre !== undefined) {
    if (!GENRES.includes(genre)) throw bad(`genre must be one of: ${GENRES.join(', ')}`);
    filter.genre = genre;
  }
  const read = get('read');
  if (read !== undefined) {
    if (read !== 'true' && read !== 'false') throw bad('read must be "true" or "false"');
    filter.read = read === 'true';
  }
  const author = get('author');
  if (author !== undefined) {
    if (!mongoose.isObjectIdOrHexString(author)) throw bad('author must be an author id');
    filter.author = author;
  }
  const tag = get('tag');
  if (tag !== undefined) {
    const t = tag.trim().toLowerCase();
    if (t.length < 1 || t.length > 20) throw bad('tag must have 1 to 20 characters');
    filter.tags = t;
  }
  const text = get('q');
  if (text !== undefined && text.trim() !== '') {
    filter.title = { $regex: escapeRegExp(text.trim()), $options: 'i' };
  }

  const sort = get('sort') ?? 'createdAt';
  if (!SORT_FIELDS.includes(sort)) throw bad(`sort must be one of: ${SORT_FIELDS.join(', ')}`);
  const order = get('order') ?? 'asc';
  if (order !== 'asc' && order !== 'desc') throw bad('order must be "asc" or "desc"');
  const dir = order === 'asc' ? 1 : -1;

  const intParam = (name, def, min, max) => {
    const v = get(name);
    if (v === undefined) return def;
    const n = /^\d+$/.test(v) ? Number(v) : NaN;
    if (!Number.isSafeInteger(n) || n < min || n > max) throw bad(`${name} must be an integer from ${min} to ${max}`);
    return n;
  };
  const limit = intParam('limit', 10, 1, 50);
  const page = intParam('page', 1, 1, 1_000_000);

  // _id as a tie-breaker keeps paging stable.
  return { filter, sort: { [sort]: dir, _id: dir }, limit, skip: (page - 1) * limit };
}
