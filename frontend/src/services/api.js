// Cliente base para peticiones HTTP al backend de BodegaCloud

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const TOKEN_KEY = 'bodegacloud_token';
const USER_KEY = 'bodegacloud_user';

export const getStoredToken = () => {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
};

export const getStoredUser = () => {
  const userJson = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
  if (!userJson) return null;
  try {
    return JSON.parse(userJson);
  } catch {
    return null;
  }
};

export const setStoredAuth = (token, user, remember = true) => {
  const targetStorage = remember ? localStorage : sessionStorage;
  // Limpiar el otro storage para evitar inconsistencias
  const otherStorage = remember ? sessionStorage : localStorage;
  otherStorage.removeItem(TOKEN_KEY);
  otherStorage.removeItem(USER_KEY);

  targetStorage.setItem(TOKEN_KEY, token);
  targetStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const removeStoredAuth = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
};

export async function apiRequest(endpoint, { method = 'GET', body, headers = {}, ...customConfig } = {}) {
  const token = getStoredToken();

  const config = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    ...customConfig,
  };

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (body) {
    config.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const url = endpoint.startsWith('http')
    ? endpoint
    : `${BASE_URL.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;

  let response;
  try {
    response = await fetch(url, config);
  } catch (err) {
    throw new Error('No se pudo conectar con el servidor. Verifica tu conexión.');
  }

  // Si el token expiró o es inválido en una ruta protegida
  if (response.status === 401 && !endpoint.includes('/auth/login')) {
    removeStoredAuth();
    window.dispatchEvent(new CustomEvent('bodegacloud:unauthorized'));
  }

  let data = null;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errorMsg = data?.message || `Error del servidor (${response.status})`;
    const error = new Error(errorMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
