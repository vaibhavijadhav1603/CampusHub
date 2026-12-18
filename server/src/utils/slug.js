const crypto = require('crypto');
const prisma = require('../config/prisma');

function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // strip accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

// "React Basics" -> "react-basics", or "react-basics-3f9a1c" if that's taken.
// The slug never changes after creation, so shared course links keep working.
async function uniqueCourseSlug(title) {
  const base = slugify(title) || 'course';
  const taken = await prisma.course.findUnique({ where: { slug: base }, select: { id: true } });
  if (!taken) return base;
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

module.exports = { slugify, uniqueCourseSlug };
