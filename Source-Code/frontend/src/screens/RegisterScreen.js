import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { validateRegisterForm, hasErrors } from '../utils/validation';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';

/**
 * RegisterScreen (Prompt 4)
 */
export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const { theme } = useSettings();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (loading) return;
    setSubmitError('');
    const validationErrors = validateRegisterForm({
      name,
      email,
      password,
      confirmPassword,
    });
    setErrors(validationErrors);
    if (hasErrors(validationErrors)) return;

    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
    } catch (err) {
      setSubmitError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text
            style={[
              styles.title,
              {
                color: theme.colors.text,
                fontSize: theme.typography.sizes.xxl,
                fontWeight: theme.typography.weights.bold,
              },
            ]}
          >
            Create Account
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: theme.colors.mutedText, fontSize: theme.typography.sizes.md },
            ]}
          >
            Start capturing accessible lecture notes today.
          </Text>

          {submitError ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: theme.colors.errorLight,
                  borderColor: theme.colors.error,
                  borderRadius: theme.radius.md,
                },
              ]}
            >
              <Ionicons name="alert-circle" size={18} color={theme.colors.error} />
              <Text style={[styles.errorBannerText, { color: theme.colors.error }]}>
                {submitError}
              </Text>
            </View>
          ) : null}

          <AppTextInput
            label="Full Name"
            value={name}
            onChangeText={setName}
            placeholder="Alex Rivera"
            error={errors.name}
            leftIcon={<Ionicons name="person-outline" size={20} color={theme.colors.mutedText} />}
          />

          <AppTextInput
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@university.edu"
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
            leftIcon={<Ionicons name="mail-outline" size={20} color={theme.colors.mutedText} />}
          />

          <AppTextInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            secureTextEntry
            autoCapitalize="none"
            error={errors.password}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={theme.colors.mutedText} />}
          />

          <AppTextInput
            label="Confirm Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
            secureTextEntry
            autoCapitalize="none"
            error={errors.confirmPassword}
            leftIcon={<Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.mutedText} />}
          />

          <AppButton
            title="Register"
            onPress={handleRegister}
            loading={loading}
            style={{ marginTop: 8 }}
          />

          <View style={styles.footerRow}>
            <Text style={{ color: theme.colors.mutedText }}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  title: { marginBottom: 6 },
  subtitle: { marginBottom: 22 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  errorBannerText: { marginLeft: 8, flex: 1 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
});
