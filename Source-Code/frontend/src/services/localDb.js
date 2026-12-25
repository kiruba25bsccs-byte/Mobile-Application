import AsyncStorage from '@react-native-async-storage/async-storage';

const USERS_KEY = '@lecturelens_local_users';
const LECTURES_KEY = '@lecturelens_local_lectures';
const RESETS_KEY = '@lecturelens_local_resets';
const SEARCH_HISTORY_KEY = '@lecturelens_local_search_history';

async function readJsonArray(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeJsonArray(key, data) {
  await AsyncStorage.setItem(key, JSON.stringify(data));
}

export async function getUsers() {
  return readJsonArray(USERS_KEY);
}

export async function saveUsers(users) {
  return writeJsonArray(USERS_KEY, users);
}

export async function getAllLectures() {
  return readJsonArray(LECTURES_KEY);
}

export async function saveAllLectures(lectures) {
  return writeJsonArray(LECTURES_KEY, lectures);
}

export async function getResetRequests() {
  return readJsonArray(RESETS_KEY);
}

export async function saveResetRequests(requests) {
  return writeJsonArray(RESETS_KEY, requests);
}

export async function getSearchHistory(userId) {
  const all = await readJsonArray(SEARCH_HISTORY_KEY);
  return userId ? all.filter((item) => item.userId === userId) : all;
}

export async function addSearchHistoryEntry(userId, query) {
  const trimmed = String(query || '').trim();
  if (!trimmed || !userId) return;
  const all = await readJsonArray(SEARCH_HISTORY_KEY);
  const filtered = all.filter(
    (item) => !(item.userId === userId && item.query.toLowerCase() === trimmed.toLowerCase())
  );
  filtered.unshift({
    userId,
    query: trimmed,
    searchedAt: new Date().toISOString(),
  });
  await writeJsonArray(SEARCH_HISTORY_KEY, filtered.slice(0, 50));
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
