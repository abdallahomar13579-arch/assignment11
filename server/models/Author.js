import mongoose from 'mongoose';
import { jsonOptions, yearValidator } from './shared.js';

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [1, 'name must have 1 to 100 characters'],
      maxlength: [100, 'name must have 1 to 100 characters'],
      unique: true,
    },
    born: { type: Number, validate: { ...yearValidator, message: 'born must be an integer between 1000 and the current year' } },
  },
  { timestamps: true, toJSON: jsonOptions }
);

export default mongoose.model('Author', authorSchema);
