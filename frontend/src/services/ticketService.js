import api from './api';

export const ticketService = {
  async createTicket(payload, files = []) {
    if (files && files.length > 0) {
      const formData = new FormData();
      formData.append('subject', payload.subject);
      formData.append('description', payload.description);
      formData.append('category', payload.category);
      if (payload.priority) formData.append('priority', payload.priority);
      if (payload.tags !== undefined) formData.append('tags', JSON.stringify(payload.tags));
      files.forEach((file) => formData.append('attachments', file));
      const { data } = await api.post('/tickets', formData);
      return data.data;
    }
    const { data } = await api.post('/tickets', payload);
    return data.data;
  },

  async getTickets(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    );
    const { data } = await api.get('/tickets', { params: cleanParams });
    return data.data;
  },

  async getTicketById(id) {
    const { data } = await api.get(`/tickets/${id}`);
    return data.data;
  },

  async updateTicket(id, payload) {
    const { data } = await api.put(`/tickets/${id}`, payload);
    return data.data;
  },

  async deleteTicket(id) {
    const { data } = await api.delete(`/tickets/${id}`);
    return data;
  },

  async restoreTicket(id) {
    const { data } = await api.post(`/tickets/${id}/restore`);
    return data.data;
  },

  async updateTags(id, tags) {
    const { data } = await api.put(`/tickets/${id}/tags`, { tags });
    return data.data;
  },

  async updateSla(id, payload) {
    const { data } = await api.put(`/tickets/${id}/sla`, payload);
    return data.data;
  },

  async bulkAction(payload) {
    const { data } = await api.post('/tickets/bulk', payload);
    return data.data;
  },

  async uploadAttachments(id, files) {
    const formData = new FormData();
    files.forEach((file) => formData.append('attachments', file));
    const { data } = await api.post(`/tickets/${id}/attachments`, formData);
    return data.data;
  },

  async deleteAttachment(id, fileId) {
    const { data } = await api.delete(`/tickets/${id}/attachments/${fileId}`);
    return data.data;
  },

  async fetchAttachmentBlob(fileId, download = false) {
    const response = await api.get(`/attachments/${fileId}`, {
      params: download ? { download: 'true' } : undefined,
      responseType: 'blob',
    });
    return response.data;
  },

  async assignTicket(id, assignedTo) {
    const { data } = await api.put(`/tickets/${id}/assign`, { assignedTo });
    return data.data;
  },

  async updateTicketStatus(id, status) {
    const { data } = await api.put(`/tickets/${id}/status`, { status });
    return data.data;
  },

  async getComments(id) {
    const { data } = await api.get(`/tickets/${id}/comments`);
    return data.data;
  },

  async addComment(id, payload, files = []) {
    const normalized = typeof payload === 'string' ? { message: payload } : payload;
    if (files && files.length > 0) {
      const formData = new FormData();
      formData.append('message', normalized.message);
      if (normalized.isInternal !== undefined) {
        formData.append('isInternal', String(Boolean(normalized.isInternal)));
      }
      if (normalized.mentions?.length) {
        formData.append('mentions', JSON.stringify(normalized.mentions));
      }
      files.forEach((file) => formData.append('attachments', file));
      const { data } = await api.post(`/tickets/${id}/comments`, formData);
      return data.data;
    }
    const { data } = await api.post(`/tickets/${id}/comments`, normalized);
    return data.data;
  },

  async editComment(id, commentId, message) {
    const { data } = await api.put(`/tickets/${id}/comments/${commentId}`, { message });
    return data.data;
  },

  async deleteComment(id, commentId) {
    const { data } = await api.delete(`/tickets/${id}/comments/${commentId}`);
    return data.data;
  },

  async resolveTicket(id, solution) {
    const { data } = await api.post(`/tickets/${id}/resolve`, { solution });
    return data.data;
  },

  async rejectResolution(id, reason) {
    const { data } = await api.post(`/tickets/${id}/reject-resolution`, { reason });
    return data.data;
  },

  async closeTicket(id, payload = {}) {
    const { data } = await api.post(`/tickets/${id}/close`, payload);
    return data.data;
  },

  async rateTicket(id, payload) {
    const { data } = await api.post(`/tickets/${id}/rating`, payload);
    return data.data;
  },

  async reopenTicket(id, reason) {
    const { data } = await api.post(`/tickets/${id}/reopen`, { reason });
    return data.data;
  },
};
