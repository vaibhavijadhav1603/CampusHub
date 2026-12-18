import axios from 'axios';

// Shared axios instance. The refresh-token interceptor is added in Phase 3.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true,
});

export default api;
