const coursesService = require('./courses.service');
const curriculumService = require('./curriculum.service');

module.exports = {
  async list(req, res) {
    const { courses, meta } = await coursesService.listPublishedCourses(req.query);
    res.json({ success: true, data: courses, meta });
  },

  async getBySlug(req, res) {
    res.json({
      success: true,
      data: await coursesService.getCourseBySlug(req.params.slug, req.user),
    });
  },

  async getForEditing(req, res) {
    res.json({
      success: true,
      data: await coursesService.getCourseForEditing(req.params.id, req.user.id),
    });
  },

  async create(req, res) {
    res.status(201).json({
      success: true,
      data: await coursesService.createCourse(req.user.id, req.body),
    });
  },

  async update(req, res) {
    res.json({
      success: true,
      data: await coursesService.updateCourse(req.params.id, req.user.id, req.body),
    });
  },

  async remove(req, res) {
    await coursesService.deleteCourse(req.params.id, req.user.id);
    res.status(204).end();
  },

  async publish(req, res) {
    res.json({
      success: true,
      data: await coursesService.setPublished(req.params.id, req.user.id, req.body.isPublished),
    });
  },

  async createSection(req, res) {
    res.status(201).json({
      success: true,
      data: await curriculumService.createSection(req.params.id, req.user.id, req.body),
    });
  },

  async updateSection(req, res) {
    res.json({
      success: true,
      data: await curriculumService.updateSection(req.params.id, req.user.id, req.body),
    });
  },

  async deleteSection(req, res) {
    await curriculumService.deleteSection(req.params.id, req.user.id);
    res.status(204).end();
  },

  async createLecture(req, res) {
    res.status(201).json({
      success: true,
      data: await curriculumService.createLecture(req.params.id, req.user.id, req.body),
    });
  },

  async updateLecture(req, res) {
    res.json({
      success: true,
      data: await curriculumService.updateLecture(req.params.id, req.user.id, req.body),
    });
  },

  async deleteLecture(req, res) {
    await curriculumService.deleteLecture(req.params.id, req.user.id);
    res.status(204).end();
  },
};
