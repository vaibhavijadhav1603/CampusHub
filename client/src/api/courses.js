import api from './axios';

const data = (res) => res.data.data;

export const fetchCourses = (params) => api.get('/courses', { params }).then((r) => r.data);
export const fetchCourse = (slug) => api.get(`/courses/${slug}`).then(data);

// Instructor
export const fetchMyCourses = () => api.get('/instructor/courses').then(data);
export const fetchCourseForEdit = (id) => api.get(`/courses/${id}/manage`).then(data);
export const createCourse = (body) => api.post('/courses', body).then(data);
export const updateCourse = (id, body) => api.patch(`/courses/${id}`, body).then(data);
export const deleteCourse = (id) => api.delete(`/courses/${id}`);
export const publishCourse = (id, isPublished) =>
  api.patch(`/courses/${id}/publish`, { isPublished }).then(data);

export const createSection = (courseId, body) =>
  api.post(`/courses/${courseId}/sections`, body).then(data);
export const updateSection = (id, body) => api.patch(`/sections/${id}`, body).then(data);
export const deleteSection = (id) => api.delete(`/sections/${id}`);

export const createLecture = (sectionId, body) =>
  api.post(`/sections/${sectionId}/lectures`, body).then(data);
export const updateLecture = (id, body) => api.patch(`/lectures/${id}`, body).then(data);
export const deleteLecture = (id) => api.delete(`/lectures/${id}`);
export const fetchInstructorStats = () => api.get('/instructor/stats').then(data);
