import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

/*
 * The access token lives in memory only (never localStorage), which limits
 * exposure to XSS. On page load the session is restored from the httpOnly
 * refresh cookie via refreshSession().
 */
let accessToken = null;
let refreshPromise = null;
let sessionExpiredHandler = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestRefresh(isRetry = false) {
  try {
    // Plain axios (not `api`) so the refresh call never triggers the interceptor below.
    const res = await axios.post(`${API_BASE_URL}/auth/refresh`, null, { withCredentials: true });
    setAccessToken(res.data.data.accessToken);
    return res.data.data;
  } catch (err) {
    // Another tab refreshed at the same moment; its new cookie is now set, so retry once.
    if (!isRetry && err.response?.data?.code === 'REFRESH_TOKEN_ROTATED') {
      await wait(300);
      return requestRefresh(true);
    }
    setAccessToken(null);
    throw err;
  }
}

/**
 * Exchanges the refresh cookie for a new access token.
 * Concurrent callers share one request. Resolves to { user, restaurant, accessToken }.
 */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = requestRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const expired = response?.status === 401 && response.data?.code === 'TOKEN_EXPIRED';

    if (expired && config && !config._retried) {
      config._retried = true;
      try {
        await refreshSession();
        return api(config);
      } catch {
        if (sessionExpiredHandler) sessionExpiredHandler();
      }
    }
    return Promise.reject(error);
  },
);

export default api;
