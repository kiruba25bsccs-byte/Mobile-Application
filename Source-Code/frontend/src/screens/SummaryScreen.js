import React from 'react';
import { View, Text, ScrollView, StyleSheet, SafeAreaView, Alert } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLectures } from '../context/LectureContext';
import { useSettings } from '../context/SettingsContext';
import DefinitionCard from '../components/DefinitionCard';
import EmptyState from '../components/EmptyState';

/**
 * SummaryScreen (Prompt 20)
 */
export default function SummaryScreen({ route }) {
  const { lectureId } = route.params || {};
  const { getLectureById } = useLectures();
  const { theme } = useSettings();
  const lecture = getLectureById(lectureId);
  const summary = lecture?.summary;

  if (!lecture || !summary) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
        <EmptyState
          icon="sparkles-outline"
          title="No Summary Yet"
          message="Open a lecture and tap 'AI Summary' to generate summaries, definitions, and learning points."
        />
      </SafeAreaView>
    );
  }

  const copyDefinition = async (def) => {
    await Clipboard.setStringAsync(`${def.term}: ${def.definition}`);
    Alert.alert('Copied', `"${def.term}" copied to clipboard.`);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.sizes.xl,
            fontWeight: '700',
            marginBottom: 4,
          }}
        >
          {lecture.lectureTitle}
        </Text>
        <Text style={{ color: theme.colors.subtleText, marginBottom: 16 }}>
          Provider: {summary.provider}
        </Text>

        {summary.note ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.colors.primaryLight,
                borderRadius: theme.radius.md,
              },
            ]}
          >
            <Text style={{ color: theme.colors.primaryDark, fontSize: theme.typography.sizes.sm }}>
              {summary.note}
            </Text>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
          <Text style={[styles.heading, { color: theme.colors.text }]}>Short Summary</Text>
          <Text style={{ color: theme.colors.text, lineHeight: 22 }}>{summary.shortSummary}</Text>
        </View>

        <View style={[styles.card, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
          <Text style={[styles.heading, { color: theme.colors.text }]}>Detailed Summary</Text>
          <Text style={{ color: theme.colors.text, lineHeight: 22 }}>{summary.detailedSummary}</Text>
        </View>

        {(summary.learningPoints || []).length > 0 ? (
          <View style={[styles.card, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
            <Text style={[styles.heading, { color: theme.colors.text }]}>Main Learning Points</Text>
            {summary.learningPoints.map((pt, i) => (
              <Text key={i} style={{ color: theme.colors.text, lineHeight: 21, marginBottom: 6 }}>
                • {pt}
              </Text>
            ))}
          </View>
        ) : null}

        {(summary.definitions || []).length > 0 ? (
          <View style={{ marginBottom: 14 }}>
            <Text style={[styles.heading, { color: theme.colors.text, marginBottom: 8 }]}>
              Key Definitions
            </Text>
            {summary.definitions.map((def) => (
              <DefinitionCard key={def.id} item={def} onCopy={copyDefinition} />
            ))}
          </View>
        ) : null}

        {(summary.keywords || []).length > 0 ? (
          <View style={[styles.card, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
            <Text style={[styles.heading, { color: theme.colors.text }]}>Important Keywords</Text>
            <View style={styles.chipWrap}>
              {summary.keywords.map((kw) => (
                <View
                  key={kw}
                  style={[
                    styles.chip,
                    { backgroundColor: theme.colors.secondaryLight, borderRadius: theme.radius.full },
                  ]}
                >
                  <Text style={{ color: theme.colors.text }}>{kw}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16, paddingBottom: 32 },
  card: { padding: 16, marginBottom: 14 },
  heading: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6 },
});
