import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSettings } from '../context/SettingsContext';
import AppButton from '../components/AppButton';

/**
 * WelcomeScreen (Prompt 2)
 */
export default function WelcomeScreen({ navigation }) {
  const { theme } = useSettings();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.hero}>
          <View
            style={[
              styles.logoCircle,
              theme.shadows.floating,
              { backgroundColor: theme.colors.primary },
            ]}
          >
            <Ionicons name="glasses-outline" size={52} color={theme.colors.white} />
          </View>
          <Text
            style={[
              styles.brand,
              {
                color: theme.colors.primaryDark,
                fontSize: theme.typography.sizes.hero,
                fontWeight: theme.typography.weights.bold,
              },
            ]}
          >
            LectureLens
          </Text>
          <Text
            style={[
              styles.tagline,
              {
                color: theme.colors.secondary,
                fontSize: theme.typography.sizes.md,
                fontWeight: theme.typography.weights.semibold,
              },
            ]}
          >
            Your Classroom. Your Notes. Your Access.
          </Text>
        </View>

        <View
          style={[
            styles.featureCard,
            theme.shadows.card,
            {
              backgroundColor: theme.colors.card,
              borderRadius: theme.radius.lg,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.description,
              {
                color: theme.colors.mutedText,
                fontSize: theme.typography.sizes.md,
              },
            ]}
          >
            Capture classroom boards, record and transcribe lecturer explanations, and combine
            both into clear, searchable, shareable notes designed for hearing-impaired students.
          </Text>

          <View style={styles.bullets}>
            {[
              { icon: 'camera-outline', text: 'Board photo capture & OCR text extraction' },
              { icon: 'mic-outline', text: 'Lecture recording & speech transcription' },
              { icon: 'sparkles-outline', text: 'Highlighted definitions & post-class summaries' },
            ].map((item) => (
              <View key={item.text} style={styles.bulletRow}>
                <Ionicons name={item.icon} size={20} color={theme.colors.primary} />
                <Text
                  style={[
                    styles.bulletText,
                    { color: theme.colors.text, fontSize: theme.typography.sizes.sm },
                  ]}
                >
                  {item.text}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <AppButton
            title="Login"
            onPress={() => navigation.navigate('Login')}
            style={{ marginBottom: 12 }}
          />
          <AppButton
            title="Create Account"
            variant="outline"
            onPress={() => navigation.navigate('Register')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
    marginTop: 28,
  },
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  brand: {
    letterSpacing: 0.4,
  },
  tagline: {
    marginTop: 6,
    textAlign: 'center',
  },
  featureCard: {
    padding: 20,
    borderWidth: 1,
    marginVertical: 24,
  },
  description: {
    lineHeight: 23,
    textAlign: 'center',
    marginBottom: 16,
  },
  bullets: {
    gap: 12,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulletText: {
    marginLeft: 10,
    flex: 1,
  },
  actions: {
    marginBottom: 12,
  },
});
