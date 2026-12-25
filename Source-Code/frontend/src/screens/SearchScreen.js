import React, { useState } from 'react';
import { View, FlatList, StyleSheet, SafeAreaView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLectures } from '../context/LectureContext';
import { useSettings } from '../context/SettingsContext';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';
import LectureCard from '../components/LectureCard';
import EmptyState from '../components/EmptyState';

/**
 * SearchScreen (Prompt 22)
 * Global search across titles, subjects, board text, transcriptions, definitions, and summaries.
 */
export default function SearchScreen({ navigation }) {
  const { searchLectures } = useLectures();
  const { theme } = useSettings();
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState('');
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const found = await searchLectures({ q: query, subject, date });
      setResults(found);
      setSearched(true);
    } catch (err) {
      Alert.alert('Search Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <View style={styles.filterBox}>
        <AppTextInput
          label="Search All Notes"
          value={query}
          onChangeText={setQuery}
          placeholder="Keyword, definition, board text..."
          leftIcon={<Ionicons name="search" size={18} color={theme.colors.mutedText} />}
        />
        <View style={styles.row}>
          <AppTextInput
            label="Subject"
            value={subject}
            onChangeText={setSubject}
            placeholder="e.g., CS"
            style={{ flex: 1 }}
          />
          <AppTextInput
            label="Date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            style={{ flex: 1 }}
          />
        </View>
        <AppButton title="Search Lectures" onPress={handleSearch} loading={loading} />
      </View>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
          <LectureCard
            lecture={item}
            onPress={() => navigation.navigate('LectureNotes', { lectureId: item.id })}
          />
        )}
        ListEmptyComponent={
          searched ? (
            <EmptyState
              icon="search-outline"
              title="No matching lectures"
              message="Try broadening your keywords or clearing the subject/date filters."
            />
          ) : (
            <EmptyState
              icon="documents-outline"
              title="Search Your Lecture Library"
              message="Search across titles, board OCR text, spoken transcriptions, definitions, and summaries."
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  filterBox: { padding: 16, paddingBottom: 8 },
  row: { flexDirection: 'row', gap: 10 },
});
