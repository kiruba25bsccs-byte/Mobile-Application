import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSettings } from '../context/SettingsContext';
import { formatDate } from '../utils/lectureUtils';

/**
 * Reusable LectureCard component (Prompt 11).
 */
export default function LectureCard({ lecture, onPress }) {
  const { theme } = useSettings();
  const boardCount = lecture.boardImages?.length || 0;
  const hasAudio = Boolean(lecture.audioRecording || lecture.transcription);
  const hasSummary = Boolean(lecture.summary?.shortSummary);

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Open lecture ${lecture.lectureTitle}`}
      style={[
        styles.card,
        theme.shadows.card,
        {
          backgroundColor: theme.colors.card,
          borderRadius: theme.radius.lg,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.subjectBadge,
            { backgroundColor: theme.colors.primaryLight, borderRadius: theme.radius.sm },
          ]}
        >
          <Text
            style={{
              color: theme.colors.primaryDark,
              fontSize: theme.typography.sizes.xs,
              fontWeight: theme.typography.weights.semibold,
            }}
          >
            {lecture.subject || 'General'}
          </Text>
        </View>
        <Text
          style={{
            color: theme.colors.subtleText,
            fontSize: theme.typography.sizes.xs,
          }}
        >
          {formatDate(lecture.lectureDate)}
        </Text>
      </View>

      <Text
        numberOfLines={2}
        style={[
          styles.title,
          {
            color: theme.colors.text,
            fontSize: theme.typography.sizes.lg,
            fontWeight: theme.typography.weights.bold,
          },
        ]}
      >
        {lecture.lectureTitle}
      </Text>

      {lecture.lecturerName ? (
        <View style={styles.metaRow}>
          <Ionicons name="person-outline" size={14} color={theme.colors.mutedText} />
          <Text
            style={[
              styles.metaText,
              { color: theme.colors.mutedText, fontSize: theme.typography.sizes.sm },
            ]}
          >
            {lecture.lecturerName}
          </Text>
        </View>
      ) : null}

      <View style={styles.statusRow}>
        <View style={styles.statusPill}>
          <Ionicons
            name="images-outline"
            size={14}
            color={boardCount > 0 ? theme.colors.primary : theme.colors.subtleText}
          />
          <Text
            style={[
              styles.statusText,
              {
                color: boardCount > 0 ? theme.colors.text : theme.colors.subtleText,
                fontSize: theme.typography.sizes.xs,
              },
            ]}
          >
            {boardCount} Board{boardCount === 1 ? '' : 's'}
          </Text>
        </View>

        <View style={styles.statusPill}>
          <Ionicons
            name={hasAudio ? 'mic' : 'mic-outline'}
            size={14}
            color={hasAudio ? theme.colors.secondary : theme.colors.subtleText}
          />
          <Text
            style={[
              styles.statusText,
              {
                color: hasAudio ? theme.colors.text : theme.colors.subtleText,
                fontSize: theme.typography.sizes.xs,
              },
            ]}
          >
            {hasAudio ? 'Recorded' : 'No Audio'}
          </Text>
        </View>

        <View style={styles.statusPill}>
          <Ionicons
            name={hasSummary ? 'sparkles' : 'sparkles-outline'}
            size={14}
            color={hasSummary ? theme.colors.success : theme.colors.subtleText}
          />
          <Text
            style={[
              styles.statusText,
              {
                color: hasSummary ? theme.colors.success : theme.colors.subtleText,
                fontSize: theme.typography.sizes.xs,
              },
            ]}
          >
            {hasSummary ? 'Summary Ready' : 'Pending'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  subjectBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  title: {
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  metaText: {
    marginLeft: 6,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    marginLeft: 4,
  },
});
