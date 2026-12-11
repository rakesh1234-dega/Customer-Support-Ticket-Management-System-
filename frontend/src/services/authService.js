import api from './api';

export const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    return data.data;
  },

  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data.data;
  },

  async forgotPassword(payload) {
    const { data } = await api.post('/auth/forgot-password', payload);
    return data;
  },

  async getMe() {
    const { data } = await api.get('/auth/me');
    return data.data;
  },

  async updateProfile(payload) {
    const { data } = await api.put('/auth/me', payload);
    return data.data;
  },

  async changePassword(payload) {
    const { data } = await api.put('/auth/change-password', payload);
    return data.data;
  },
};
