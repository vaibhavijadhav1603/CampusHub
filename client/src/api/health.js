import api from './axios';

export async function getHealth() {
  const { data } = await api.get('/health');
  return data;
}
