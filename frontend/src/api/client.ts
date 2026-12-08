import axios, { AxiosError } from 'axios';
import type { ErrorResponse } from '../types/api';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:8080';

export const WS_URL =
  import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws';

export const TOKEN_STORAGE_KEY = 'tournament_tracker_jwt';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ErrorResponse>) => {
    if (error.response?.status === 401) {
      const hadToken = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
      const requestUrl = error.config?.url || '';
      const isAuthEndpoint = requestUrl.includes('/api/auth/');
      if (hadToken && !isAuthEndpoint) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        unauthorizedHandler?.();
      }
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ErrorResponse>(error)) {
    const serverMessage = error.response?.data?.message;
    if (serverMessage && typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
      return serverMessage;
    }
    if (error.code === 'ERR_NETWORK') {
      return 'Cannot reach the Tournament Tracker backend. Is it running on port 8080?';
    }
    if (error.response?.status === 403) {
      return 'Access denied. You do not have permission or a valid access code.';
    }
    if (error.response?.status === 429) {
      return 'Too many requests — slow down for a few seconds and try again!';
    }
    if (error.response?.status === 404) {
      return 'Requested resource was not found.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
