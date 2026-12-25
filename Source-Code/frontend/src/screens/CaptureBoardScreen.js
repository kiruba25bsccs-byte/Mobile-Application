import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Modal,
  StyleSheet,
  SafeAreaView,
  Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { useLectures } from '../context/LectureContext';
import { useSettings } from '../context/SettingsContext';
import { API_BASE_URL } from '../services/api';
import { showAlert, confirmAction } from '../utils/dialogs';
import AppButton from '../components/AppButton';
import AppTextInput from '../components/AppTextInput';

/**
 * CaptureBoardScreen (Prompt 14)
 * Supports camera capture, gallery pick, compression, upload, OCR warning/status,
 * and editable extracted board text.
 */
export default function CaptureBoardScreen({ route }) {
  const { lectureId } = route.params;
  const { getLectureById, uploadBoardImage, deleteBoardImage, updateLecture } =
    useLectures();
  const { theme } = useSettings();
  const lecture = getLectureById(lectureId);

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [previewAsset, setPreviewAsset] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [extractedText, setExtractedText] = useState(lecture?.extractedText || '');
  const [savingText, setSavingText] = useState(false);
  const [ocrStatus, setOcrStatus] = useState('');
  const [selectedImageUrl, setSelectedImageUrl] = useState(null);

  const getBoardImageUri = (img) =>
    img?.filename ? `${API_BASE_URL}/uploads/${img.filename}` : img?.url;

  const compressImage = async (uri) => {
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1280 } }],
      { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG }
    );
    return {
      uri: manipulated.uri,
      fileName: `board-${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
    };
  };

  const openCamera = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Permission Required', 'Camera access is needed to photograph boards.');
        return;
      }
    }
    setCameraOpen(true);
  };

  const takePhoto = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      const compressed = await compressImage(photo.uri);
      setPreviewAsset(compressed);
      setCameraOpen(false);
    } catch (err) {
      Alert.alert('Camera Error', err.message);
    }
  };

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) {
      const compressed = await compressImage(result.assets[0].uri);
      setPreviewAsset(compressed);
    }
  };

  const handleUpload = async () => {
    if (!previewAsset) return;
    setUploading(true);
    setOcrStatus('');
    try {
      const data = await uploadBoardImage(lectureId, previewAsset);
      setPreviewAsset(null);
      if (data.lecture?.extractedText) {
        setExtractedText(data.lecture.extractedText);
      }
      if (data.ocr?.warning) {
        setOcrStatus(data.ocr.warning);
      } else if (data.ocr?.text) {
        setOcrStatus('Board text extracted successfully via OCR.');
      } else {
        setOcrStatus('Board image uploaded successfully.');
      }
    } catch (err) {
      Alert.alert('Upload Failed', err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = (imageId) => {
    confirmAction({
      title: 'Delete Photo',
      message: 'Remove this board photograph from the lecture?',
      confirmText: 'Delete',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteBoardImage(lectureId, imageId);
        } catch (err) {
          showAlert('Error', err.message);
        }
      },
    });
  };

  const handleSaveExtractedText = async () => {
    setSavingText(true);
    try {
      await updateLecture(lectureId, { extractedText });
      Alert.alert('Saved', 'Board text updated.');
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSavingText(false);
    }
  };

  if (cameraOpen) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />
        <View style={styles.cameraControls}>
          <TouchableOpacity onPress={() => setCameraOpen(false)} style={styles.camSideBtn}>
            <Ionicons name="close" size={28} color="#FFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={takePhoto} style={styles.shutterBtn}>
            <View style={styles.shutterInner} />
          </TouchableOpacity>
          <View style={styles.camSideBtn} />
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.sizes.lg,
            fontWeight: theme.typography.weights.bold,
            marginBottom: 10,
          }}
        >
          Capture Classroom Board
        </Text>

        <View style={styles.buttonRow}>
          <AppButton
            title="Open Camera"
            onPress={openCamera}
            icon={<Ionicons name="camera-outline" size={20} color="#FFF" />}
            style={{ flex: 1 }}
          />
          <AppButton
            title="Gallery"
            variant="secondary"
            onPress={pickFromGallery}
            icon={<Ionicons name="images-outline" size={20} color="#FFF" />}
            style={{ flex: 1 }}
          />
        </View>

        {previewAsset ? (
          <View style={[styles.previewCard, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
            <Image source={{ uri: previewAsset.uri }} style={styles.previewImage} resizeMode="cover" />
            <View style={styles.buttonRow}>
              <AppButton
                title="Upload & Run OCR"
                onPress={handleUpload}
                loading={uploading}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Retake"
                variant="outline"
                onPress={() => setPreviewAsset(null)}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : null}

        {ocrStatus ? (
          <View
            style={[
              styles.infoBox,
              {
                backgroundColor: theme.colors.primaryLight,
                borderRadius: theme.radius.md,
              },
            ]}
          >
            <Text style={{ color: theme.colors.primaryDark, fontSize: theme.typography.sizes.sm }}>
              {ocrStatus}
            </Text>
          </View>
        ) : null}

        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.sizes.md,
            fontWeight: theme.typography.weights.semibold,
            marginTop: 12,
            marginBottom: 8,
          }}
        >
          Saved Board Photos ({lecture?.boardImages?.length || 0})
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          {(lecture?.boardImages || []).map((img) => {
            const uri = getBoardImageUri(img);
            return (
              <View key={img.id} style={styles.thumbWrap}>
                <TouchableOpacity onPress={() => setSelectedImageUrl(uri)} activeOpacity={0.85}>
                  <Image
                    source={{ uri }}
                    style={[styles.thumb, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1 }]}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDeleteImage(img.id)}
                  style={[styles.deleteBadge, { backgroundColor: theme.colors.error }]}
                >
                  <Ionicons name="trash-outline" size={14} color="#FFF" />
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>

        <Modal
          visible={Boolean(selectedImageUrl)}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedImageUrl(null)}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              onPress={() => setSelectedImageUrl(null)}
              style={styles.modalClose}
            >
              <Ionicons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            {selectedImageUrl ? (
              <Image
                source={{ uri: selectedImageUrl }}
                style={styles.fullImage}
                resizeMode="contain"
              />
            ) : null}
          </View>
        </Modal>

        <AppTextInput
          label="Extracted Board Text (Editable)"
          value={extractedText}
          onChangeText={setExtractedText}
          placeholder="OCR text will appear here, or type/edit board notes manually..."
          multiline
          numberOfLines={6}
          inputStyle={{ minHeight: 140 }}
        />

        <AppButton
          title="Save Board Text"
          onPress={handleSaveExtractedText}
          loading={savingText}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16 },
  buttonRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  previewCard: { padding: 12, marginBottom: 14 },
  previewImage: { width: '100%', height: 220, borderRadius: 12, marginBottom: 12 },
  infoBox: { padding: 12, marginBottom: 12 },
  thumbWrap: { marginRight: 12, position: 'relative' },
  thumb: { width: 110, height: 84, borderRadius: 10 },
  deleteBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  cameraControls: {
    position: 'absolute',
    bottom: 36,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  camSideBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  shutterBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalClose: {
    position: 'absolute',
    top: 40,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  fullImage: { width: '100%', height: '80%' },
});
