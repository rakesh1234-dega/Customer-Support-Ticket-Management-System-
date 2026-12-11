import api from './api';

export const dashboardService = {
  async getCustomerDashboard() {
    const { data } = await api.get('/dashboard/customer');
    return data.data;
  },

  async getEmployeeDashboard() {
    const { data } = await api.get('/dashboard/employee');
    return data.data;
  },

  async getAdminDashboard() {
    const { data } = await api.get('/dashboard/admin');
    return data.data;
  },
};
