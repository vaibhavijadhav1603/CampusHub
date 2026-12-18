const { z } = require('zod');

// Trims text and removes invisible control characters (keeps newlines and tabs).
// We don't strip HTML here: React escapes everything it renders, so "<script>" in
// a course title shows up as text and never runs.
// eslint-disable-next-line no-control-regex -- matching control characters is the point here
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const safeText = (min, max, label = 'This field') =>
  z
    .string()
    .transform((s) => s.replace(CONTROL_CHARS, '').trim())
    .pipe(
      z
        .string()
        .min(min, `${label} must be at least ${min} characters`)
        .max(max, `${label} must be at most ${max} characters`)
    );

module.exports = { safeText };
