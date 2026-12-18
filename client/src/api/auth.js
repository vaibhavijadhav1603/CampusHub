import api from './axios';

export const loginRequest = (body) => api.post('/auth/login', body).then((r) => r.data.data);
export const registerRequest = (body) => api.post('/auth/register', body).then((r) => r.data.data);
export const logoutRequest = () => api.post('/auth/logout');
