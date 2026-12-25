import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, Alert } from 'react-native';
import { useLectures } from '../context/LectureContext';
import { useSettings } from '../context/SettingsContext';
import { validateCreateLectureForm, hasErrors } from '../utils/validation';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';

/**
 * CreateLectureScreen (Prompt 13)
 */
export default function CreateLectureScreen({ navigation }) {
  const { createLecture } = useLectures();
  const { theme } = useSettings();

  const [lectureTitle, setLectureTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [lecturerName, setLecturerName] = useState('');
  const [lectureDate, setLectureDate] = useState(new Date().toISOString().slice(0, 10));
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (loading) return;
    const validationErrors = validateCreateLectureForm({
      lectureTitle,
      subject,
      lectureDate,
    });
    setErrors(validationErrors);
    if (hasErrors(validationErrors)) return;

    setLoading(true);
    try {
      const lecture = await createLecture({
        lectureTitle: lectureTitle.trim(),
        subject: subject.trim(),
        lecturerName: lecturerName.trim(),
        lectureDate: lectureDate.trim(),
      });
      navigation.replace('LectureNotes', { lectureId: lecture.id });
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not create lecture.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text
          style={{
            color: theme.colors.mutedText,
            fontSize: theme.typography.sizes.sm,
            marginBottom: 16,
          }}
        >
          Create a workspace to capture board photos, record audio, and generate accessible notes.
        </Text>

        <AppTextInput
          label="Lecture Title *"
          value={lectureTitle}
          onChangeText={setLectureTitle}
          placeholder="e.g., Introduction to Neural Networks"
          error={errors.lectureTitle}
        />

        <AppTextInput
          label="Subject *"
          value={subject}
          onChangeText={setSubject}
          placeholder="e.g., Computer Science"
          error={errors.subject}
        />

        <AppTextInput
          label="Lecturer Name"
          value={lecturerName}
          onChangeText={setLecturerName}
          placeholder="e.g., Dr. Anita Sharma"
        />

        <AppTextInput
          label="Lecture Date (YYYY-MM-DD) *"
          value={lectureDate}
          onChangeText={setLectureDate}
          placeholder="2026-12-25"
          error={errors.lectureDate}
        />

        <View style={styles.actions}>
          <AppButton title="Save & Open Lecture" onPress={handleSave} loading={loading} />
          <AppButton
            title="Cancel"
            variant="outline"
            onPress={() => navigation.goBack()}
            style={{ marginTop: 10 }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 20 },
  actions: { marginTop: 12 },
});
