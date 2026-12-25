import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  Share,
} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useLectures } from '../context/LectureContext';
import { useSettings } from '../context/SettingsContext';
import { API_BASE_URL } from '../services/api';
import { formatDate, buildShareableText, normalizeSearch } from '../utils/lectureUtils';
import { showAlert, confirmAction } from '../utils/dialogs';
import ExpandableSection from '../components/ExpandableSection';
import DefinitionCard from '../components/DefinitionCard';
import AppButton from '../components/AppButton';
import AppTextInput from '../components/AppTextInput';

/**
 * LectureNotesScreen (Prompts 17, 18, 21, 23)
 */
export default function LectureNotesScreen({ route, navigation }) {
  const { lectureId } = route.params;
  const {
    getLectureById,
    combineLectureNotes,
    summarizeLecture,
    updateLecture,
    deleteLecture,
  } = useLectures();
  const { theme } = useSettings();
  const lecture = getLectureById(lectureId);

  const [inLectureSearch, setInLectureSearch] = useState('');
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState(lecture?.organisedNotes || '');
  const [busyCombine, setBusyCombine] = useState(false);
  const [busySummarize, setBusySummarize] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);

  const q = normalizeSearch(inLectureSearch);

  const filteredDefs = useMemo(() => {
    const defs = lecture?.definitions || [];
    if (!q) return defs;
    return defs.filter((d) =>
      `${d.term} ${d.definition}`.toLowerCase().includes(q)
    );
  }, [lecture?.definitions, q]);

  if (!lecture) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={{ color: theme.colors.text, fontSize: 16 }}>
            Lecture not found.
          </Text>
          <AppButton
            title="Go Back"
            onPress={() => navigation.goBack()}
            style={{ marginTop: 16 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const handleCombine = async () => {
    setBusyCombine(true);
    try {
      const data = await combineLectureNotes(lecture.id);
      setNotesDraft(data.lecture?.organisedNotes || '');
      Alert.alert('Notes Combined', 'Board content and audio transcription have been merged.');
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setBusyCombine(false);
    }
  };

  const handleSummarize = async () => {
    setBusySummarize(true);
    try {
      await summarizeLecture(lecture.id);
      navigation.navigate('Summary', { lectureId: lecture.id });
    } catch (err) {
      Alert.alert('Summary Error', err.message);
    } finally {
      setBusySummarize(false);
    }
  };

  const handleSaveNotes = async () => {
    try {
      await updateLecture(lecture.id, { organisedNotes: notesDraft });
      setEditingNotes(false);
      Alert.alert('Saved', 'Organised notes updated.');
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleShareText = async () => {
    try {
      await Share.share({
        title: lecture.lectureTitle,
        message: buildShareableText(lecture),
      });
    } catch (err) {
      Alert.alert('Share Error', err.message);
    }
  };

  const handleExportPdf = async () => {
    try {
      const html = `
        <html>
          <body style="font-family: Arial, sans-serif; padding: 24px; color: #0F172A;">
            <h1 style="color: #1E3A8A;">${lecture.lectureTitle}</h1>
            <p><strong>Subject:</strong> ${lecture.subject || 'N/A'} | <strong>Lecturer:</strong> ${lecture.lecturerName || 'N/A'} | <strong>Date:</strong> ${formatDate(lecture.lectureDate)}</p>
            ${lecture.summary?.shortSummary ? `<h2>Summary</h2><p>${lecture.summary.shortSummary}</p>` : ''}
            ${lecture.definitions?.length ? `<h2>Important Definitions</h2><ul>${lecture.definitions.map((d) => `<li><strong>${d.term}:</strong> ${d.definition}</li>`).join('')}</ul>` : ''}
            <h2>Organised Notes</h2>
            <pre style="white-space: pre-wrap; font-family: Arial, sans-serif;">${lecture.organisedNotes || 'No organised notes yet.'}</pre>
          </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
      } else {
        Alert.alert('PDF Created', `Saved to ${uri}`);
      }
    } catch (err) {
      Alert.alert('PDF Export Error', err.message);
    }
  };

  const handleDeleteLecture = () => {
    if (busyDelete) return;
    confirmAction({
      title: 'Delete Lecture',
      message: 'Are you sure you want to permanently delete this lecture and its notes?',
      confirmText: 'Delete',
      destructive: true,
      onConfirm: async () => {
        setBusyDelete(true);
        try {
          await deleteLecture(lecture.id);
          if (navigation.canGoBack()) {
            navigation.goBack();
          } else {
            navigation.navigate('Dashboard');
          }
        } catch (err) {
          showAlert('Delete Failed', err.message || 'Could not delete lecture.');
        } finally {
          setBusyDelete(false);
        }
      },
    });
  };

  const handleCopyDef = async (def) => {
    await Clipboard.setStringAsync(`${def.term}: ${def.definition}`);
    Alert.alert('Copied', `Definition for "${def.term}" copied to clipboard.`);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View
          style={[
            styles.overviewCard,
            theme.shadows.card,
            { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg },
          ]}
        >
          <Text
            style={{
              color: theme.colors.primary,
              fontSize: theme.typography.sizes.xs,
              fontWeight: '700',
              textTransform: 'uppercase',
            }}
          >
            {lecture.subject}
          </Text>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.sizes.xl,
              fontWeight: '700',
              marginTop: 4,
            }}
          >
            {lecture.lectureTitle}
          </Text>
          <Text style={{ color: theme.colors.mutedText, marginTop: 4 }}>
            {lecture.lecturerName ? `${lecture.lecturerName} • ` : ''}
            {formatDate(lecture.lectureDate)}
          </Text>

          <View style={styles.actionGrid}>
            <AppButton
              title="Board Photo"
              onPress={() => navigation.navigate('CaptureBoard', { lectureId: lecture.id })}
              icon={<Ionicons name="camera-outline" size={18} color="#FFF" />}
              style={{ flex: 1 }}
            />
            <AppButton
              title="Record Audio"
              variant="secondary"
              onPress={() => navigation.navigate('RecordLecture', { lectureId: lecture.id })}
              icon={<Ionicons name="mic-outline" size={18} color="#FFF" />}
              style={{ flex: 1 }}
            />
          </View>

          <View style={[styles.actionGrid, { marginTop: 8 }]}>
            <AppButton
              title="Combine Notes"
              variant="outline"
              loading={busyCombine}
              onPress={handleCombine}
              style={{ flex: 1 }}
            />
            <AppButton
              title="AI Summary"
              variant="outline"
              loading={busySummarize}
              onPress={handleSummarize}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        <AppTextInput
          value={inLectureSearch}
          onChangeText={setInLectureSearch}
          placeholder="Search inside this lecture..."
          leftIcon={<Ionicons name="search" size={18} color={theme.colors.mutedText} />}
        />

        <ExpandableSection
          title="Organised Notes"
          icon="document-text-outline"
          defaultExpanded
        >
          {editingNotes ? (
            <>
              <AppTextInput
                value={notesDraft}
                onChangeText={setNotesDraft}
                multiline
                numberOfLines={8}
                inputStyle={{ minHeight: 180 }}
              />
              <View style={styles.actionGrid}>
                <AppButton title="Save" onPress={handleSaveNotes} style={{ flex: 1 }} />
                <AppButton
                  title="Cancel"
                  variant="outline"
                  onPress={() => setEditingNotes(false)}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : (
            <>
              <Text style={{ color: theme.colors.text, lineHeight: 22 }}>
                {lecture.organisedNotes ||
                  'No combined notes yet. Tap "Combine Notes" after adding board text or audio transcription.'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setNotesDraft(lecture.organisedNotes || '');
                  setEditingNotes(true);
                }}
                style={{ marginTop: 10, alignSelf: 'flex-start' }}
              >
                <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>
                  Edit Organised Notes
                </Text>
              </TouchableOpacity>
            </>
          )}
        </ExpandableSection>

        <ExpandableSection
          title="Important Definitions"
          icon="bookmark-outline"
          badge={String(filteredDefs.length)}
          defaultExpanded
        >
          {filteredDefs.length > 0 ? (
            filteredDefs.map((def) => (
              <DefinitionCard key={def.id} item={def} onCopy={handleCopyDef} />
            ))
          ) : (
            <Text style={{ color: theme.colors.mutedText }}>
              No definitions extracted yet. Combine notes or generate an AI summary.
            </Text>
          )}
        </ExpandableSection>

        <ExpandableSection
          title="Board Content"
          icon="images-outline"
          badge={String(lecture.boardImages?.length || 0)}
        >
          {(lecture.boardImages || []).length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {lecture.boardImages.map((img) => {
                const uri = img?.filename
                  ? `${API_BASE_URL}/uploads/${img.filename}`
                  : img?.url;
                return (
                  <Image
                    key={img.id}
                    source={{ uri }}
                    style={[styles.boardThumb, { backgroundColor: theme.colors.surface }]}
                    resizeMode="cover"
                  />
                );
              })}
            </ScrollView>
          ) : null}
          <Text style={{ color: theme.colors.text, lineHeight: 21 }}>
            {lecture.extractedText || 'No board OCR text added yet.'}
          </Text>
        </ExpandableSection>

        <ExpandableSection title="Audio Transcription" icon="mic-outline">
          <Text style={{ color: theme.colors.text, lineHeight: 21 }}>
            {lecture.transcription || 'No lecture transcription added yet.'}
          </Text>
        </ExpandableSection>

        <ExpandableSection title="Key Topics" icon="pricetags-outline">
          <View style={styles.chipWrap}>
            {(lecture.keyTopics || []).length > 0 ? (
              lecture.keyTopics.map((topic) => (
                <View
                  key={topic}
                  style={[
                    styles.chip,
                    { backgroundColor: theme.colors.secondaryLight, borderRadius: theme.radius.full },
                  ]}
                >
                  <Text style={{ color: theme.colors.text, fontSize: theme.typography.sizes.xs }}>
                    {topic}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={{ color: theme.colors.mutedText }}>No topics extracted yet.</Text>
            )}
          </View>
        </ExpandableSection>

        <ExpandableSection title="AI Summary" icon="sparkles-outline">
          {lecture.summary?.shortSummary ? (
            <>
              <Text style={{ color: theme.colors.text, lineHeight: 22, marginBottom: 10 }}>
                {lecture.summary.shortSummary}
              </Text>
              <AppButton
                title="View Full Summary"
                variant="outline"
                onPress={() => navigation.navigate('Summary', { lectureId: lecture.id })}
              />
            </>
          ) : (
            <Text style={{ color: theme.colors.mutedText }}>
              Tap "AI Summary" above to generate a summary from this lecture's content.
            </Text>
          )}
        </ExpandableSection>

        <View style={styles.bottomActions}>
          <View style={styles.actionGrid}>
            <AppButton
              title="Share Notes"
              variant="secondary"
              onPress={handleShareText}
              icon={<Ionicons name="share-social-outline" size={18} color="#FFF" />}
              style={{ flex: 1 }}
            />
            <AppButton
              title="Export PDF"
              onPress={handleExportPdf}
              icon={<Ionicons name="document-outline" size={18} color="#FFF" />}
              style={{ flex: 1 }}
            />
          </View>
          <AppButton
            title="Delete Lecture"
            variant="danger"
            onPress={handleDeleteLecture}
            loading={busyDelete}
            disabled={busyDelete}
            style={{ marginTop: 10 }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16, paddingBottom: 32 },
  overviewCard: { padding: 16, marginBottom: 14 },
  actionGrid: { flexDirection: 'row', gap: 10, marginTop: 14 },
  boardThumb: { width: 120, height: 90, borderRadius: 10, marginRight: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6 },
  bottomActions: { marginTop: 8 },
});
