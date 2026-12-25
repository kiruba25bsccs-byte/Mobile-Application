import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createTheme } from '../theme/theme';

const SETTINGS_KEY = '@lecturelens_settings';

const defaultSettings = {
  isDark: false,
  fontScale: 1,
  notificationsEnabled: true,
  highContrastMode: false,
  sharePrivacyDefault: 'summary-only',
};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaultSettings);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(SETTINGS_KEY);
        if (stored) {
          setSettings((prev) => ({ ...prev, ...JSON.parse(stored) }));
        }
      } catch {
        // Ignore storage read errors and keep defaults
      }
    })();
  }, []);

  const updateSettings = async (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  };

  const theme = useMemo(
    () => createTheme(settings.isDark, settings.fontScale),
    [settings.isDark, settings.fontScale]
  );

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, theme }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}
