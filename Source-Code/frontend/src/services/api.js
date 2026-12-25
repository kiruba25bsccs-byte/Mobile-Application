/**
 * LectureLens runs in 100% OFFLINE-FIRST mode on the device.
 * All accounts, lectures, board photos, audio recordings, notes, definitions,
 * and summaries are stored locally on the phone using AsyncStorage + expo-file-system.
 *
 * No localhost, 127.0.0.1, 10.0.2.2, or cloud backend URL is required.
 */
export const OFFLINE_MODE = true;
export const API_BASE_URL = '';

export function setAuthToken() {
  // No remote bearer token needed in offline local mode
}

export async function apiRequest() {
  throw new Error(
    'LectureLens operates offline on-device. Remote API requests are disabled.'
  );
}
