import { Alert, Platform } from 'react-native';

/**
 * Cross-platform alert dialog that works reliably on Web, iOS, and Android.
 */
export function showAlert(title, message) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

/**
 * Cross-platform confirmation dialog.
 * On React Native Web, Alert.alert() does NOT invoke button onPress callbacks,
 * so we use window.confirm() on web and Alert.alert() on native platforms.
 */
export function confirmAction({
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  destructive = false,
  onConfirm,
}) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const confirmed = window.confirm(message ? `${title}\n\n${message}` : title);
    if (confirmed && typeof onConfirm === 'function') {
      onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: cancelText, style: 'cancel' },
    {
      text: confirmText,
      style: destructive ? 'destructive' : 'default',
      onPress: onConfirm,
    },
  ]);
}
