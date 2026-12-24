import { API_URL } from './constants';

// In-memory token holder synced strictly with HttpOnly cookie authentication;
// also optionally stored in sessionStorage only for Socket.IO cross-origin handshake if cookie isn't sent.
let authToken = null;

export const setAuthToken = (token) => {
  authToken = token || null;
  if (typeof window !== 'undefined') {
    if (token) {
      window.sessionStorage.setItem('deeper_jwt', token);
    } else {
      window.sessionStorage.removeItem('deeper_jwt');
    }
  }
};

export const getAuthToken = () => {
  if (authToken) return authToken;
  if (typeof window !== 'undefined') {
    return window.sessionStorage.getItem('deeper_jwt');
  }
  return null;
};

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok || payload?.success === false) {
    const err = payload?.error || {};
    throw new ApiError(
      err.message || `Request failed (${res.status})`,
      res.status,
      err.code || 'REQUEST_FAILED',
      err.details || null
    );
  }

  return payload?.data;
}

