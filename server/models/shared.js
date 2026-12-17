// One toJSON transform shared by every model.
export function toJSONTransform(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash; // never leaves the server
  return ret;
}

export const jsonOptions = { versionKey: false, transform: toJSONTransform };

export const yearValidator = {
  validator: (v) =>
    v == null || (Number.isInteger(v) && v >= 1000 && v <= new Date().getFullYear()),
  message: 'year must be an integer between 1000 and the current year',
};
