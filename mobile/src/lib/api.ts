import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://part-time-1-2jef.onrender.com/api/v1';
export const SOCKET_URL =
  process.env.EXPO_PUBLIC_SOCKET_URL || 'https://part-time-1-2jef.onrender.com';

const REFRESH_KEY = 'wc_refresh_token';
const API_URL_KEY = 'wc_api_base_url';
let accessTokenInMemory: string | null = null;
let currentBaseUrl = DEFAULT_API_BASE_URL;

export const getApiBaseUrl = () => currentBaseUrl;

export const setApiBaseUrl = async (url: string) => {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) return;
  currentBaseUrl = cleaned.endsWith('/api/v1') ? cleaned : `${cleaned}/api/v1`;
  api.defaults.baseURL = currentBaseUrl;
  await SecureStore.setItemAsync(API_URL_KEY, currentBaseUrl).catch(() => null);
};

export const loadStoredApiBaseUrl = async () => {
  try {
    const saved = await SecureStore.getItemAsync(API_URL_KEY);
    if (saved) {
      currentBaseUrl = saved;
      api.defaults.baseURL = saved;
    }
  } catch {
    // ignore
  }
};

export const setTokens = async (accessToken: string | null, refreshToken?: string | null) => {
  accessTokenInMemory = accessToken;
  if (refreshToken) {
    await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
  } else if (refreshToken === null) {
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  }
};

export const getAccessToken = () => accessTokenInMemory;
export const getStoredRefreshToken = () => SecureStore.getItemAsync(REFRESH_KEY);

export const extractApiError = (err: unknown, fallback = 'Request failed'): string => {
  const axErr = err as {
    response?: {
      data?: {
        error?: {
          message?: string;
          details?: Array<{ path?: string; message?: string }>;
        };
      };
    };
    message?: string;
  };
  if (!axErr?.response) {
    return `Cannot reach server at ${currentBaseUrl}. Connect USB (adb reverse) or update Server URL.`;
  }
  const details = axErr.response.data?.error?.details;
  if (Array.isArray(details) && details.length > 0) {
    return details
      .map((d) => (d.path ? `${d.path}: ${d.message || 'invalid'}` : d.message || 'invalid'))
      .join('\n');
  }
  return axErr.response.data?.error?.message || axErr.message || fallback;
};

export const api = axios.create({
  baseURL: currentBaseUrl,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
    'x-client-platform': 'mobile',
  },
});

api.interceptors.request.use((config) => {
  config.baseURL = currentBaseUrl;
  if (accessTokenInMemory) {
    config.headers.Authorization = `Bearer ${accessTokenInMemory}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      const storedRefresh = await getStoredRefreshToken();
      if (storedRefresh) {
        try {
          const refreshRes = await axios.post(
            `${currentBaseUrl}/auth/refresh`,
            { refreshToken: storedRefresh },
            { headers: { 'x-client-platform': 'mobile' }, timeout: 15000 }
          );
          const { accessToken, refreshToken } = refreshRes.data.data;
          await setTokens(accessToken, refreshToken);
          original.headers.Authorization = `Bearer ${accessToken}`;
          return api(original);
        } catch {
          await setTokens(null, null);
        }
      }
    }
    return Promise.reject(error);
  }
);
