import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SettingsProvider, useSettings } from './src/context/SettingsContext';
import { AuthProvider } from './src/context/AuthContext';
import { LectureProvider } from './src/context/LectureContext';
import AppNavigator from './src/navigation/AppNavigator';

function Root() {
  const { theme } = useSettings();
  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <AppNavigator />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AuthProvider>
          <LectureProvider>
            <Root />
          </LectureProvider>
        </AuthProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
