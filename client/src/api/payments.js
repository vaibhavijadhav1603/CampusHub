import api from './axios';

const data = (res) => res.data.data;

export const createOrder = (courseId) =>
  api.post('/payments/create-order', { courseId }).then(data);
export const verifyPayment = (body) => api.post('/payments/verify', body).then(data);
