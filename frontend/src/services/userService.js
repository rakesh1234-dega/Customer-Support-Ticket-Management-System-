import api from './api';

export const userService = {
  async getUsers(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    );
    const { data } = await api.get('/users', { params: cleanParams });
    return data.data;
  },

  async getEmployees(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    );
    const { data } = await api.get('/users/employees', { params: cleanParams });
    return data.data;
  },

  async getMentionableStaff() {
    const { data } = await api.get('/users/mentionable');
    return data.data;
  },

  async createEmployee(payload) {
    const { data } = await api.post('/users/employees', payload);
    return data.data;
  },

  async getUserById(id) {
    const { data } = await api.get(`/users/${id}`);
    return data.data;
  },

  async updateUser(id, payload) {
    const { data } = await api.put(`/users/${id}`, payload);
    return data.data;
  },

  async resetUserPassword(id, newPassword) {
    const { data } = await api.put(`/users/${id}/reset-password`, { newPassword });
    return data.data;
  },

  async deleteUser(id) {
    const { data } = await api.delete(`/users/${id}`);
    return data.data;
  },

  async restoreUser(id) {
    const { data } = await api.post(`/users/${id}/restore`);
    return data.data;
  },
};
