import axios from 'axios';
import { disconnectSocket } from './socket';

export const api = axios.create({ baseURL: '/api', headers: { 'Content-Type': 'application/json' } });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use((res) => res, (err) => {
  if (err.response?.status === 401) {
    const isAuthPage = window.location.pathname === '/login' || window.location.pathname === '/register';
    localStorage.removeItem('token');
    sessionStorage.removeItem('playState');
    disconnectSocket();
    if (!isAuthPage) {
      window.location.replace('/login');
    }
  }
  return Promise.reject(err);
});
