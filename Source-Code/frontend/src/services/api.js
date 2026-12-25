import { Platform } from 'react-native';

/**
 * Default backend URL:
 * - Android emulator reaches host machine via 10.0.2.2
 * - iOS simulator & web use localhost
 * Override via EXPO_PUBLIC_API_URL in .env when running on a physical device.
 */
const DEFAULT_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE_URL;

let authToken = null;

export function setAuthToken(token) {
  authToken = token;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, isFormData = false, timeoutMs = 15000 } = options;

  const headers = {};
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: isFormData
        ? body
        : body !== undefined
        ? JSON.stringify(body)
        : undefined,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || `Request failed (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please check your connection to the server.');
    }
    if (
      err instanceof TypeError &&
      /failed to fetch|network request failed/i.test(err.message)
    ) {
      throw new Error(
        `Cannot reach LectureLens backend at ${API_BASE_URL}. Make sure the backend server is running (npm run dev).`
      );
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
