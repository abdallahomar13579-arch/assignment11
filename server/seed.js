import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
  console.error('SEED_PASSWORD must be set (8 characters to 72 bytes). See .env.example.');
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist', { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Book.deleteMany({}), Author.deleteMany({}), User.deleteMany({})]);
  await Promise.all([User.syncIndexes(), Author.syncIndexes(), Book.syncIndexes()]);

  const passwordHash = await bcrypt.hash(password, 12);
  const [alice, bob] = await User.create([
    { email: 'alice@example.com', passwordHash },
    { email: 'bob@example.com', passwordHash },
  ]);
  await User.create({ email: 'admin@example.com', passwordHash, role: 'admin' });

  const [tolkien, asimov, austen, sagan] = await Author.create([
    { name: 'J.R.R. Tolkien', born: 1892 },
    { name: 'Isaac Asimov', born: 1920 },
    { name: 'Jane Austen', born: 1775 },
    { name: 'Carl Sagan', born: 1934 },
  ]);

  const b = (owner, author, title, year, genre, extra = {}) => ({ owner: owner._id, author: author._id, title, year, genre, ...extra });
  await Book.create([
    b(alice, tolkien, 'The Hobbit', 1937, 'fantasy', { read: true, rating: 5, tags: ['classic', 'adventure'] }),
    b(alice, tolkien, 'The Fellowship of the Ring', 1954, 'fantasy', { tags: ['classic'] }),
    b(alice, asimov, 'Foundation', 1951, 'fiction', { read: true, rating: 4, tags: ['sci-fi'] }),
    b(alice, sagan, 'Cosmos', 1980, 'science'),
    b(bob, austen, 'Pride and Prejudice', 1813, 'fiction', { read: true, rating: 4, tags: ['romance', 'classic'] }),
    b(bob, sagan, 'Cosmos', 1980, 'science', { read: true }), // same book as Alice: allowed (per-owner uniqueness)
    b(bob, asimov, 'I, Robot', 1950, 'fiction'),
    b(bob, sagan, 'The Demon-Haunted World', 1995, 'non-fiction', { tags: ['skepticism'] }),
  ]);
  console.log('Seeded 3 users (alice, bob, admin), 4 authors, 8 books.');
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
