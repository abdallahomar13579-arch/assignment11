import mongoose from 'mongoose';
import { jsonOptions, yearValidator } from './shared.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must have 1 to 100 characters'],
      maxlength: [100, 'title must have 1 to 100 characters'],
    },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'Author', required: [true, 'author is required'] },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    year: { type: Number, required: [true, 'year is required'], validate: yearValidator },
    genre: {
      type: String,
      enum: { values: GENRES, message: `genre must be one of: ${GENRES.join(', ')}` },
      default: 'other',
    },
    read: { type: Boolean, default: false },
    rating: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 5),
        message: 'rating must be an integer from 1 to 5, or null',
      },
    },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, minlength: [1, 'a tag must have 1 to 20 characters'], maxlength: [20, 'a tag must have 1 to 20 characters'] }],
      default: [],
      validate: { validator: (v) => v.length <= 5, message: 'a book can have at most 5 tags' },
    },
  },
  { timestamps: true, toJSON: jsonOptions }
);

// Mongoose only runs path validators for MODIFIED paths, so a PATCH that sends only
// { read: false } would skip a validator attached to `rating`. A pre-validate check
// always sees the whole (merged) document.
bookSchema.pre('validate', function () {
  if (this.rating != null && this.read !== true) {
    this.invalidate('rating', 'a rating is only allowed when the book is read', this.rating);
  }
});

// Unique per owner; the title comparison is case-insensitive (collation strength 2).
bookSchema.index(
  { owner: 1, author: 1, title: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

export default mongoose.model('Book', bookSchema);
