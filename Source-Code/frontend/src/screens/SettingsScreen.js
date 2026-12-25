import React from 'react';
import { View, Text, Switch, ScrollView, StyleSheet, SafeAreaView } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import AppButton from '../components/AppButton';

/**
 * SettingsScreen (Prompt 23)
 */
export default function SettingsScreen() {
  const { logout } = useAuth();
  const { settings, updateSettings, theme } = useSettings();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.card, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Appearance & Accessibility</Text>

          <View style={styles.row}>
            <Text style={{ color: theme.colors.text, fontSize: theme.typography.sizes.md }}>
              Dark Mode
            </Text>
            <Switch
              value={settings.isDark}
              onValueChange={(val) => updateSettings({ isDark: val })}
            />
          </View>

          <View style={styles.row}>
            <Text style={{ color: theme.colors.text, fontSize: theme.typography.sizes.md }}>
              High Contrast Mode
            </Text>
            <Switch
              value={settings.highContrastMode}
              onValueChange={(val) => updateSettings({ highContrastMode: val })}
            />
          </View>

          <Text style={{ color: theme.colors.mutedText, marginTop: 12, marginBottom: 8 }}>
            Text Size
          </Text>
          <View style={styles.sizeRow}>
            {[
              { label: 'Small', scale: 0.9 },
              { label: 'Normal', scale: 1 },
              { label: 'Large', scale: 1.15 },
            ].map((opt) => (
              <AppButton
                key={opt.label}
                title={opt.label}
                variant={settings.fontScale === opt.scale ? 'primary' : 'outline'}
                onPress={() => updateSettings({ fontScale: opt.scale })}
                style={{ flex: 1 }}
              />
            ))}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Notifications & Privacy</Text>

          <View style={styles.row}>
            <Text style={{ color: theme.colors.text, fontSize: theme.typography.sizes.md }}>
              Summary Ready Alerts
            </Text>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(val) => updateSettings({ notificationsEnabled: val })}
            />
          </View>
        </View>

        <AppButton title="Logout" variant="danger" onPress={logout} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16 },
  card: { padding: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  sizeRow: { flexDirection: 'row', gap: 8 },
});
