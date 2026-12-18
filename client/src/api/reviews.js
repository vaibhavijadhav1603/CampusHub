import api from './axios';

export const fetchReviews = (courseId, page) =>
  api.get(`/courses/${courseId}/reviews`, { params: { page, limit: 5 } }).then((r) => r.data);
export const createReview = (courseId, body) =>
  api.post(`/courses/${courseId}/reviews`, body).then((r) => r.data.data);
export const updateReview = (id, body) =>
  api.patch(`/reviews/${id}`, body).then((r) => r.data.data);
export const deleteReview = (id) => api.delete(`/reviews/${id}`);
