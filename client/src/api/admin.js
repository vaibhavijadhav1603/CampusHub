import api from './axios';

export const fetchAdminStats = () => api.get('/admin/stats').then((r) => r.data.data);
export const fetchAdminUsers = (params) => api.get('/admin/users', { params }).then((r) => r.data);
export const fetchAdminCourses = (params) =>
  api.get('/admin/courses', { params }).then((r) => r.data);
export const unpublishCourseAsAdmin = (id) =>
  api.patch(`/admin/courses/${id}/unpublish`).then((r) => r.data.data);
