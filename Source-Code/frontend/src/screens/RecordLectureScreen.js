import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, SafeAreaView, Alert } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { useLectures } from '../context/LectureContext';
import { useSettings } from '../context/SettingsContext';
import { formatRecordingDuration } from '../utils/lectureUtils';
import { showAlert, confirmAction } from '../utils/dialogs';
import AppButton from '../components/AppButton';
import AppTextInput from '../components/AppTextInput';

/**
 * RecordLectureScreen (Prompt 15)
 * Uses expo-av for recording, pause, resume, stop, duration tracking, upload,
 * and editable transcription review.
 */
export default function RecordLectureScreen({ route }) {
  const { lectureId } = route.params;
  const { getLectureById, uploadAudio, deleteAudio, updateLecture } = useLectures();
  const { theme } = useSettings();
  const lecture = getLectureById(lectureId);

  const recordingRef = useRef(null);
  const soundRef = useRef(null);
  const timerRef = useRef(null);

  const [status, setStatus] = useState('idle'); // idle | recording | paused | stopped
  const [isPlaying, setIsPlaying] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [recordedUri, setRecordedUri] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [transcription, setTranscription] = useState(lecture?.transcription || '');
  const [transcriptionNotice, setTranscriptionNotice] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [savingText, setSavingText] = useState(false);

  // Sync transcription if lecture reloads from backend/cache
  useEffect(() => {
    if (typeof lecture?.transcription === 'string') {
      setTranscription(lecture.transcription);
    }
  }, [lecture?.id, lecture?.transcription]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => {});
      }
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
      }
    };
  }, []);

  const togglePlayback = async () => {
    const uri = recordedUri || lecture?.audioRecording?.uri || lecture?.audioRecording?.url;
    if (!uri) {
      showAlert('No Audio', 'Record or save an audio clip first.');
      return;
    }
    try {
      if (isPlaying && soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
        setIsPlaying(false);
        return;
      }
      const { sound } = await Audio.Sound.createAsync({ uri });
      soundRef.current = sound;
      setIsPlaying(true);
      sound.setOnPlaybackStatusUpdate((st) => {
        if (st.didJustFinish) {
          setIsPlaying(false);
          sound.unloadAsync().catch(() => {});
          soundRef.current = null;
        }
      });
      await sound.playAsync();
    } catch (err) {
      setIsPlaying(false);
      showAlert('Playback Error', err.message || 'Could not play saved audio.');
    }
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setDurationSeconds((s) => s + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Microphone permission is needed to record lectures.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setDurationSeconds(0);
      setRecordedUri(null);
      setStatus('recording');
      startTimer();
    } catch (err) {
      Alert.alert('Recording Error', err.message);
    }
  };

  const pauseRecording = async () => {
    if (!recordingRef.current) return;
    try {
      await recordingRef.current.pauseAsync();
      stopTimer();
      setStatus('paused');
    } catch (err) {
      Alert.alert('Pause Error', err.message);
    }
  };

  const resumeRecording = async () => {
    if (!recordingRef.current) return;
    try {
      await recordingRef.current.startAsync();
      startTimer();
      setStatus('recording');
    } catch (err) {
      Alert.alert('Resume Error', err.message);
    }
  };

  const stopRecording = async () => {
    if (!recordingRef.current) return;
    try {
      stopTimer();
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      setRecordedUri(uri);
      setStatus('stopped');
    } catch (err) {
      Alert.alert('Stop Error', err.message);
    }
  };

  const handleUpload = async () => {
    if (!recordedUri) return;
    setUploading(true);
    setTranscriptionNotice('');
    try {
      const data = await uploadAudio(lectureId, recordedUri, durationSeconds);
      if (data.lecture?.transcription) {
        setTranscription(data.lecture.transcription);
      }
      if (data.transcription?.warning) {
        setTranscriptionNotice(data.transcription.warning);
      } else if (data.transcription?.text) {
        setTranscriptionNotice('Speech transcribed successfully.');
      } else {
        setTranscriptionNotice('Audio uploaded successfully.');
      }
    } catch (err) {
      Alert.alert('Upload Error', err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAudio = () => {
    confirmAction({
      title: 'Delete Audio',
      message: 'Remove the saved audio recording from this lecture?',
      confirmText: 'Delete',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteAudio(lectureId);
          setRecordedUri(null);
          setStatus('idle');
          setDurationSeconds(0);
          setSaveMessage('Audio recording deleted.');
          setSaveError('');
        } catch (err) {
          setSaveError(err.message || 'Failed to delete audio.');
          showAlert('Error', err.message);
        }
      },
    });
  };

  const handleSaveTranscription = async () => {
    if (savingText) return;
    setSavingText(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const updated = await updateLecture(lectureId, {
        transcription: String(transcription ?? ''),
      });
      if (typeof updated?.transcription === 'string') {
        setTranscription(updated.transcription);
      }
      setSaveMessage('Transcription saved successfully.');
      showAlert('Saved', 'Transcription saved permanently.');
    } catch (err) {
      const msg = err.message || 'Failed to save transcription. Please try again.';
      setSaveError(msg);
      showAlert('Save Failed', msg);
    } finally {
      setSavingText(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View
          style={[
            styles.recorderCard,
            theme.shadows.card,
            { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg },
          ]}
        >
          <Ionicons
            name={status === 'recording' ? 'mic' : 'mic-outline'}
            size={48}
            color={status === 'recording' ? theme.colors.error : theme.colors.primary}
          />
          <Text
            style={{
              color: theme.colors.text,
              fontSize: 38,
              fontWeight: '700',
              marginVertical: 8,
            }}
          >
            {formatRecordingDuration(durationSeconds)}
          </Text>
          <Text
            style={{
              color: theme.colors.mutedText,
              fontSize: theme.typography.sizes.sm,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 18,
            }}
          >
            Status: {status}
          </Text>

          <View style={styles.controlsRow}>
            {status === 'idle' || status === 'stopped' ? (
              <AppButton title="Start Recording" onPress={startRecording} style={{ flex: 1 }} />
            ) : null}

            {status === 'recording' ? (
              <>
                <AppButton
                  title="Pause"
                  variant="secondary"
                  onPress={pauseRecording}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Stop"
                  variant="danger"
                  onPress={stopRecording}
                  style={{ flex: 1 }}
                />
              </>
            ) : null}

            {status === 'paused' ? (
              <>
                <AppButton title="Resume" onPress={resumeRecording} style={{ flex: 1 }} />
                <AppButton
                  title="Stop"
                  variant="danger"
                  onPress={stopRecording}
                  style={{ flex: 1 }}
                />
              </>
            ) : null}
          </View>

          {recordedUri ? (
            <AppButton
              title="Save Audio to Device"
              onPress={handleUpload}
              loading={uploading}
              style={{ marginTop: 12, width: '100%' }}
            />
          ) : null}

          {recordedUri || lecture?.audioRecording ? (
            <AppButton
              title={isPlaying ? 'Stop Playback' : 'Play Saved Audio'}
              variant="secondary"
              onPress={togglePlayback}
              style={{ marginTop: 10, width: '100%' }}
            />
          ) : null}

          {lecture?.audioRecording ? (
            <AppButton
              title="Delete Saved Audio"
              variant="outline"
              onPress={handleDeleteAudio}
              style={{ marginTop: 10, width: '100%' }}
            />
          ) : null}
        </View>

        {transcriptionNotice ? (
          <View
            style={[
              styles.infoBox,
              { backgroundColor: theme.colors.primaryLight, borderRadius: theme.radius.md },
            ]}
          >
            <Text style={{ color: theme.colors.primaryDark, fontSize: theme.typography.sizes.sm }}>
              {transcriptionNotice}
            </Text>
          </View>
        ) : null}

        <AppTextInput
          label="Lecture Transcription (Editable)"
          value={transcription}
          onChangeText={setTranscription}
          placeholder="Speech transcription will appear here, or type/edit manually..."
          multiline
          numberOfLines={7}
          inputStyle={{ minHeight: 160 }}
        />

        <AppButton
          title="Save Transcription"
          onPress={handleSaveTranscription}
          loading={savingText}
          disabled={savingText}
        />

        {saveMessage ? (
          <View
            style={[
              styles.infoBox,
              {
                backgroundColor: theme.colors.successLight,
                borderColor: theme.colors.success,
                borderWidth: 1,
                borderRadius: theme.radius.md,
                marginTop: 12,
              },
            ]}
          >
            <Text style={{ color: theme.colors.success, fontSize: theme.typography.sizes.sm }}>
              {saveMessage}
            </Text>
          </View>
        ) : null}

        {saveError ? (
          <View
            style={[
              styles.infoBox,
              {
                backgroundColor: theme.colors.errorLight,
                borderColor: theme.colors.error,
                borderWidth: 1,
                borderRadius: theme.radius.md,
                marginTop: 12,
              },
            ]}
          >
            <Text style={{ color: theme.colors.error, fontSize: theme.typography.sizes.sm }}>
              {saveError}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16 },
  recorderCard: {
    alignItems: 'center',
    padding: 24,
    marginBottom: 16,
  },
  controlsRow: { flexDirection: 'row', gap: 12, width: '100%' },
  infoBox: { padding: 12, marginBottom: 14 },
});
