import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { isValidEmail } from '../utils/validation';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';

/**
 * ProfileScreen (Prompt 23)
 */
export default function ProfileScreen({ navigation }) {
  const { user, updateProfile, logout } = useAuth();
  const { theme } = useSettings();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Validation', 'Name cannot be empty.');
      return;
    }
    if (!isValidEmail(email)) {
      Alert.alert('Validation', 'Please enter a valid email address.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), email: email.trim() });
      Alert.alert('Success', 'Profile updated.');
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.avatarWrap}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
            <Ionicons name="person" size={44} color="#FFF" />
          </View>
          <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: '700' }}>
            {user?.name}
          </Text>
          <Text style={{ color: theme.colors.mutedText }}>{user?.email}</Text>
        </View>

        <AppTextInput label="Full Name" value={name} onChangeText={setName} />
        <AppTextInput
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <AppButton title="Save Changes" onPress={handleSave} loading={saving} />
        <AppButton
          title="Settings & Accessibility"
          variant="outline"
          onPress={() => navigation.navigate('Settings')}
          style={{ marginTop: 12 }}
        />
        <AppButton
          title="Logout"
          variant="danger"
          onPress={logout}
          style={{ marginTop: 12 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 20 },
  avatarWrap: { alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
});
