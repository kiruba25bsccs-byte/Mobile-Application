import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useLectures } from '../context/LectureContext';
import { useSettings } from '../context/SettingsContext';
import { formatDate, normalizeSearch } from '../utils/lectureUtils';
import LectureCard from '../components/LectureCard';
import AppTextInput from '../components/AppTextInput';
import EmptyState from '../components/EmptyState';

/**
 * DashboardScreen (Prompts 9 & 12)
 */
export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { lectures, loading, loadLectures } = useLectures();
  const { theme } = useSettings();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLectures = useMemo(() => {
    const q = normalizeSearch(searchQuery);
    if (!q) return lectures;
    return lectures.filter((l) =>
      [l.lectureTitle, l.subject, l.lecturerName, l.transcription, l.extractedText]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [lectures, searchQuery]);

  const recordedCount = useMemo(
    () => lectures.filter((l) => l.audioRecording || l.transcription).length,
    [lectures]
  );

  const summaryCount = useMemo(
    () => lectures.filter((l) => l.summary?.shortSummary).length,
    [lectures]
  );

  const firstName = (user?.name || 'Student').split(' ')[0];

  const renderHeader = () => (
    <View>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: theme.colors.mutedText,
              fontSize: theme.typography.sizes.sm,
            }}
          >
            {formatDate(new Date().toISOString())}
          </Text>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.sizes.xxl,
              fontWeight: theme.typography.weights.bold,
              marginTop: 2,
            }}
          >
            Hello, {firstName}
          </Text>
        </View>
        <View style={styles.iconGroup}>
          <TouchableOpacity
            onPress={() =>
              Alert.alert(
                'Notifications',
                summaryCount > 0
                  ? `${summaryCount} lecture summary${summaryCount === 1 ? ' is' : 'ies are'} ready to review.`
                  : 'All caught up! No new notifications.'
              )
            }
            accessibilityLabel="Notifications"
            style={[
              styles.headerIcon,
              { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
            ]}
          >
            <Ionicons name="notifications-outline" size={22} color={theme.colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Profile')}
            accessibilityLabel="Open profile"
            style={[
              styles.headerIcon,
              { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
            ]}
          >
            <Ionicons name="person-outline" size={22} color={theme.colors.primaryDark} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View
          style={[
            styles.statCard,
            theme.shadows.card,
            { backgroundColor: theme.colors.primary, borderRadius: theme.radius.lg },
          ]}
        >
          <Ionicons name="book-outline" size={22} color={theme.colors.white} />
          <Text style={styles.statValue}>{lectures.length}</Text>
          <Text style={styles.statLabel}>Total Lectures</Text>
        </View>
        <View
          style={[
            styles.statCard,
            theme.shadows.card,
            { backgroundColor: theme.colors.secondary, borderRadius: theme.radius.lg },
          ]}
        >
          <Ionicons name="mic-outline" size={22} color={theme.colors.white} />
          <Text style={styles.statValue}>{recordedCount}</Text>
          <Text style={styles.statLabel}>Recorded Notes</Text>
        </View>
      </View>

      <View style={styles.quickRow}>
        <TouchableOpacity
          onPress={() => navigation.navigate('CreateLecture')}
          style={[
            styles.quickCard,
            { backgroundColor: theme.colors.card, borderColor: theme.colors.border, borderRadius: theme.radius.md },
          ]}
        >
          <Ionicons name="add-circle-outline" size={22} color={theme.colors.primary} />
          <Text style={[styles.quickText, { color: theme.colors.text }]}>New Lecture</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.navigate('Search')}
          style={[
            styles.quickCard,
            { backgroundColor: theme.colors.card, borderColor: theme.colors.border, borderRadius: theme.radius.md },
          ]}
        >
          <Ionicons name="search-outline" size={22} color={theme.colors.secondary} />
          <Text style={[styles.quickText, { color: theme.colors.text }]}>Search Notes</Text>
        </TouchableOpacity>
      </View>

      <AppTextInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Quick filter lectures..."
        leftIcon={<Ionicons name="search" size={18} color={theme.colors.mutedText} />}
        style={{ marginBottom: 14 }}
      />

      <Text
        style={{
          color: theme.colors.text,
          fontSize: theme.typography.sizes.lg,
          fontWeight: theme.typography.weights.bold,
          marginBottom: 10,
        }}
      >
        {searchQuery ? 'Matching Lectures' : 'Recent Lectures'}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={filteredLectures}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        renderItem={({ item }) => (
          <LectureCard
            lecture={item}
            onPress={() => navigation.navigate('LectureNotes', { lectureId: item.id })}
          />
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadLectures} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="albums-outline"
            title={searchQuery ? 'No matching lectures' : 'No lectures yet'}
            message={
              searchQuery
                ? 'Try another search term or clear your filter.'
                : 'Create your first lecture to start capturing board photos and audio transcriptions.'
            }
            actionTitle={!searchQuery ? 'Create New Lecture' : undefined}
            onAction={!searchQuery ? () => navigation.navigate('CreateLecture') : undefined}
          />
        }
      />

      <TouchableOpacity
        onPress={() => navigation.navigate('CreateLecture')}
        accessibilityRole="button"
        accessibilityLabel="Create new lecture"
        style={[
          styles.fab,
          theme.shadows.floating,
          { backgroundColor: theme.colors.primary },
        ]}
      >
        <Ionicons name="add" size={28} color={theme.colors.white} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  listContent: { padding: 16, paddingBottom: 96 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  iconGroup: { flexDirection: 'row', gap: 10 },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  statCard: { flex: 1, padding: 16 },
  statValue: { color: '#FFF', fontSize: 28, fontWeight: '700', marginTop: 6 },
  statLabel: { color: '#E2E8F0', fontSize: 13, marginTop: 2 },
  quickRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    gap: 8,
  },
  quickText: { fontWeight: '600' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
