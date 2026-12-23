const DEFAULT_API_URL = 'http://localhost:3000/api';

export const getApiBaseUrl = (apiUrl?: string): string => {
  const configuredApiUrl = apiUrl?.trim() || DEFAULT_API_URL;
  return `${configuredApiUrl.replace(/\/+$/, '').replace(/\/api$/i, '')}/api`;
};

export const apiBaseUrl = getApiBaseUrl(import.meta.env.VITE_API_URL);
