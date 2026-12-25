import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';

const MEDIA_ROOT = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}lecturelens/`
  : null;
const IMAGES_DIR = MEDIA_ROOT ? `${MEDIA_ROOT}images/` : null;
const AUDIO_DIR = MEDIA_ROOT ? `${MEDIA_ROOT}audio/` : null;

async function ensureDir(dirUri) {
  if (!dirUri || Platform.OS === 'web') return;
  const info = await FileSystem.getInfoAsync(dirUri);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dirUri, { intermediates: true });
  }
}

/**
 * Copy a captured/picked board photo into permanent app document storage.
 * On Android/iOS, returns a permanent `file://` URI inside app storage.
 * On Web, converts to a persistent data URL so it survives reloads inside AsyncStorage.
 */
export async function saveBoardImageLocally(sourceUri, filename) {
  if (Platform.OS === 'web') {
    const response = await fetch(sourceUri);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve({ uri: reader.result, size: blob.size });
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  await ensureDir(IMAGES_DIR);
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const destUri = `${IMAGES_DIR}${safeName}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  const info = await FileSystem.getInfoAsync(destUri);
  return { uri: destUri, size: info.exists ? info.size || 0 : 0 };
}

/**
 * Copy a recorded audio file into permanent app document storage.
 */
export async function saveAudioLocally(sourceUri, filename) {
  if (Platform.OS === 'web') {
    const response = await fetch(sourceUri);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve({ uri: reader.result, size: blob.size });
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  await ensureDir(AUDIO_DIR);
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const destUri = `${AUDIO_DIR}${safeName}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  const info = await FileSystem.getInfoAsync(destUri);
  return { uri: destUri, size: info.exists ? info.size || 0 : 0 };
}

/**
 * Delete a locally stored file safely (ignores missing files and web data URIs).
 */
export async function deleteLocalFile(fileUri) {
  if (!fileUri || Platform.OS === 'web') return;
  if (!fileUri.startsWith('file://')) return;
  try {
    const info = await FileSystem.getInfoAsync(fileUri);
    if (info.exists) {
      await FileSystem.deleteAsync(fileUri, { idempotent: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}
