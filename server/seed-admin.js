import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set (see .env.example).');
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 8 || Buffer.byteLength(ADMIN_PASSWORD) > 72) {
  console.error('ADMIN_PASSWORD must be 8 characters to 72 bytes.');
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist', { serverSelectionTimeoutMS: 5000 });
  await User.init();
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  // Create, or replace the password and role of the existing account (keeps its books).
  await User.findOneAndUpdate(
    { email: ADMIN_EMAIL.trim().toLowerCase() },
    { $set: { passwordHash, role: 'admin' } },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`Administrator ready: ${ADMIN_EMAIL.trim().toLowerCase()}`);
} catch (err) {
  console.error('seed-admin failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
