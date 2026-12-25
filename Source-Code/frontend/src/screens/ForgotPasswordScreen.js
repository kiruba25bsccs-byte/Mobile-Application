import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { isValidEmail } from '../utils/validation';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';

export default function ForgotPasswordScreen({ navigation }) {
  const { forgotPassword } = useAuth();
  const { theme } = useSettings();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    setMessage('');
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const data = await forgotPassword(email.trim());
      setMessage(data.message || 'Reset instructions queued.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.sizes.xxl,
            fontWeight: theme.typography.weights.bold,
            marginBottom: 8,
          }}
        >
          Reset Password
        </Text>
        <Text style={{ color: theme.colors.mutedText, marginBottom: 22 }}>
          Enter your registered email address and we will queue password reset instructions.
        </Text>

        <AppTextInput
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          placeholder="you@university.edu"
          keyboardType="email-address"
          autoCapitalize="none"
          error={error}
          leftIcon={<Ionicons name="mail-outline" size={20} color={theme.colors.mutedText} />}
        />

        {message ? (
          <View
            style={[
              styles.successBox,
              {
                backgroundColor: theme.colors.successLight,
                borderColor: theme.colors.success,
                borderRadius: theme.radius.md,
              },
            ]}
          >
            <Text style={{ color: theme.colors.success }}>{message}</Text>
          </View>
        ) : null}

        <AppButton title="Send Reset Request" onPress={handleSubmit} loading={loading} />
        <AppButton
          title="Back to Login"
          variant="outline"
          onPress={() => navigation.navigate('Login')}
          style={{ marginTop: 12 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  successBox: { borderWidth: 1, padding: 12, marginBottom: 16 },
});
