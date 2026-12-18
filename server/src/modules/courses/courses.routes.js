const { Router } = require('express');
const c = require('./courses.controller');
const s = require('./courses.schema');
const validate = require('../../middleware/validate');
const requireRole = require('../../middleware/requireRole');
const { authenticate, optionalAuth } = require('../../middleware/auth');

const router = Router();
const instructor = [authenticate, requireRole('INSTRUCTOR')];

// Public
router.get('/courses', validate({ query: s.listCoursesQuery }), c.list);
router.get('/courses/:slug', optionalAuth, validate({ params: s.slugParams }), c.getBySlug);

// Instructor (ownership is checked in the service layer)
router.post('/courses', ...instructor, validate({ body: s.createCourseBody }), c.create);
router.get('/courses/:id/manage', ...instructor, validate({ params: s.idParams }), c.getForEditing);
router.patch(
  '/courses/:id',
  ...instructor,
  validate({ params: s.idParams, body: s.updateCourseBody }),
  c.update
);
router.delete('/courses/:id', ...instructor, validate({ params: s.idParams }), c.remove);
router.patch(
  '/courses/:id/publish',
  ...instructor,
  validate({ params: s.idParams, body: s.publishBody }),
  c.publish
);

// Sections & lectures
router.post(
  '/courses/:id/sections',
  ...instructor,
  validate({ params: s.idParams, body: s.sectionBody }),
  c.createSection
);
router.patch(
  '/sections/:id',
  ...instructor,
  validate({ params: s.idParams, body: s.updateSectionBody }),
  c.updateSection
);
router.delete('/sections/:id', ...instructor, validate({ params: s.idParams }), c.deleteSection);
router.post(
  '/sections/:id/lectures',
  ...instructor,
  validate({ params: s.idParams, body: s.lectureBody }),
  c.createLecture
);
router.patch(
  '/lectures/:id',
  ...instructor,
  validate({ params: s.idParams, body: s.updateLectureBody }),
  c.updateLecture
);
router.delete('/lectures/:id', ...instructor, validate({ params: s.idParams }), c.deleteLecture);

module.exports = router;
