import { apiRequest, setStoredAuth, removeStoredAuth, getStoredToken, getStoredUser } from './api';

export const authService = {
  async login(email, password, remember = true) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });

    if (data?.token && data?.usuario) {
      setStoredAuth(data.token, data.usuario, remember);
    }

    return data;
  },

  logout() {
    removeStoredAuth();
  },

  getCurrentUser() {
    return getStoredUser();
  },

  getToken() {
    return getStoredToken();
  },

  isTokenExpired(token) {
    if (!token) return true;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      const payload = JSON.parse(atob(parts[1]));
      if (!payload.exp) return false;
      const nowInSeconds = Math.floor(Date.now() / 1000);
      return payload.exp <= nowInSeconds;
    } catch {
      return true;
    }
  },
};
