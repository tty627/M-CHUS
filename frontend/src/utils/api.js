import axios from 'axios';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  verifyEmail: (params) => api.get('/auth/verify-email', { params }),
};

export const profileAPI = {
  getMe: () => api.get('/profile/me'),
  completeProfile: (data) => api.put('/profile/complete', data),
  deleteAccount: () => api.delete('/profile/me'),
  uploadAvatar: (formData) => api.post('/profile/avatar', formData),
};

export const postsAPI = {
  getPosts: (params) => api.get('/posts', { params }),
  getPost: (id) => api.get(`/posts/${id}`),
  createPost: (data) => api.post('/posts', data),
  updatePost: (id, data) => api.put(`/posts/${id}`, data),
  deletePost: (id) => api.delete(`/posts/${id}`),
  participate: (id) => api.post(`/posts/${id}/participate`),
  cancelParticipation: (id) => api.delete(`/posts/${id}/participate`),
  getParticipants: (id) => api.get(`/posts/${id}/participants`),
  kickParticipant: (postId, userId) => api.delete(`/posts/${postId}/participants/${userId}`),
  uploadImages: (formData) => api.post('/posts/upload-images', formData),
  lockPost: (id, locked) => api.put(`/posts/${id}/lock`, { locked }),
};

export const commentsAPI = {
  getComments: (postId) => api.get(`/posts/${postId}/comments`),
  addComment: (postId, data) => api.post(`/posts/${postId}/comments`, data),
  deleteComment: (id) => api.delete(`/comments/${id}`),
};

export const notificationsAPI = {
  getNotifications: () => api.get('/notifications'),
  getUnreadCount: () => api.get('/notifications/unread-count'),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
};


export const usersAPI = {
  getProfile: (id) => api.get(`/users/${id}/profile`),
  getPosts: (id) => api.get(`/users/${id}/posts`),
};

export const checkinAPI = {
  generateCode: (postId) => api.post(`/checkin/${postId}/generate`),
  verifyCode: (postId, code) => api.post(`/checkin/${postId}/verify`, { code }),
  getStatus: (postId) => api.get(`/checkin/${postId}/status`),
};

export const feedbackAPI = {
  submitFeedback: (postId, data) => api.post(`/feedback/${postId}`, data),
  getFeedbacks: (postId) => api.get(`/feedback/${postId}`),
  submitPlatformFeedback: (data) => api.post('/feedback/platform', data),
};

export const reportsAPI = {
  submitReport: (postId, data) => api.post(`/reports/${postId}`, data),
  getReasons: () => api.get('/reports/reasons'),
  getReports: (status) => api.get('/reports/admin/all', { params: { status } }),
  reviewReport: (reportId, status) => api.put(`/reports/admin/${reportId}`, { status }),
};

export const activityChatAPI = {
  getMessages: (postId) => api.get(`/activity-chat/${postId}`),
  sendMessage: (postId, content) => api.post(`/activity-chat/${postId}`, { content }),
};

export const forumAPI = {
  getCategories: () => api.get('/forum/categories'),
  getTopics: (params) => api.get('/forum/topics', { params }),
  getTopic: (id) => api.get(`/forum/topics/${id}`),
  createTopic: (data) => api.post('/forum/topics', data),
  deleteTopic: (id) => api.delete(`/forum/topics/${id}`),
  createReply: (topicId, data) => api.post(`/forum/topics/${topicId}/replies`, data),
  deleteReply: (id) => api.delete(`/forum/replies/${id}`),
};

export default api;
