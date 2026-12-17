import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:5000/api/v1';
export const SOCKET_URL =
  process.env.EXPO_PUBLIC_SOCKET_URL || 'http://10.0.2.2:5000';

const REFRESH_KEY = 'wc_refresh_token';
let accessTokenInMemory: string | null = null;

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

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'x-client-platform': 'mobile',
  },
});

api.interceptors.request.use((config) => {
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
            `${API_BASE_URL}/auth/refresh`,
            { refreshToken: storedRefresh },
            { headers: { 'x-client-platform': 'mobile' } }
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
