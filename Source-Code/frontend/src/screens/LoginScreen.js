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
import { validateLoginForm, hasErrors } from '../utils/validation';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';

/**
 * LoginScreen (Prompt 3)
 */
export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const { theme } = useSettings();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (loading) return;
    setSubmitError('');
    const validationErrors = validateLoginForm({ email, password });
    setErrors(validationErrors);
    if (hasErrors(validationErrors)) return;

    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setSubmitError(err.message || 'Unable to sign in. Please try again.');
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
            Welcome Back
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: theme.colors.mutedText, fontSize: theme.typography.sizes.md },
            ]}
          >
            Sign in to access your LectureLens notes.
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
            placeholder="Enter your password"
            secureTextEntry
            autoCapitalize="none"
            error={errors.password}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={theme.colors.mutedText} />}
          />

          <TouchableOpacity
            onPress={() => navigation.navigate('ForgotPassword')}
            style={styles.forgotLink}
          >
            <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>
              Forgot Password?
            </Text>
          </TouchableOpacity>

          <AppButton title="Login" onPress={handleLogin} loading={loading} />

          <View style={styles.footerRow}>
            <Text style={{ color: theme.colors.mutedText }}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Register</Text>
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
  subtitle: { marginBottom: 24 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  errorBannerText: { marginLeft: 8, flex: 1 },
  forgotLink: { alignSelf: 'flex-end', marginBottom: 20 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
});
