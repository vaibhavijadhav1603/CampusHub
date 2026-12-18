import api from './axios';

const data = (res) => res.data.data;

export const enrollInCourse = (courseId) => api.post(`/courses/${courseId}/enroll`).then(data);
export const fetchMyEnrollments = () => api.get('/me/enrollments').then(data);
export const setLectureComplete = (lectureId, completed) =>
  (completed
    ? api.post(`/lectures/${lectureId}/complete`)
    : api.delete(`/lectures/${lectureId}/complete`)
  ).then(data);
