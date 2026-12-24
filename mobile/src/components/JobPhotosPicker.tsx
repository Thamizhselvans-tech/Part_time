import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export interface JobImageItem {
  url: string;
  key?: string;
  localUri?: string;
  isCover?: boolean;
  description?: string;
  width?: number;
  height?: number;
  mimeType?: string;
  sizeBytes?: number;
  status?: 'uploading' | 'uploaded' | 'error';
  errorMsg?: string;
}

interface JobPhotosPickerProps {
  items: JobImageItem[];
  onChange: (next: JobImageItem[]) => void;
  maxImages?: number;
  jobId?: string;
}

export const JobPhotosPicker: React.FC<JobPhotosPickerProps> = ({
  items,
  onChange,
  maxImages = 5,
  jobId,
}) => {
  const { colors } = useAuth();
  const [busy, setBusy] = useState(false);

  const processAndUpload = async (asset: ImagePicker.ImagePickerAsset, replaceIndex?: number) => {
    if (asset.width && asset.height && (asset.width < 200 || asset.height < 200)) {
      Alert.alert('Image too small', 'Please select a clear photo at least 200×200 pixels.');
      return;
    }

    const tempUri = asset.uri;
    const isFirst = items.length === 0 && replaceIndex === undefined;
    const pendingItem: JobImageItem = {
      url: tempUri,
      localUri: tempUri,
      isCover: replaceIndex !== undefined ? items[replaceIndex]?.isCover : isFirst,
      description: replaceIndex !== undefined ? items[replaceIndex]?.description : '',
      width: asset.width,
      height: asset.height,
      status: 'uploading',
    };

    const nextList = [...items];
    const targetIdx = replaceIndex !== undefined ? replaceIndex : nextList.length;
    if (replaceIndex !== undefined) {
      const oldItem = nextList[replaceIndex];
      if (oldItem?.key) {
        api.delete('/uploads/job-image', { data: { key: oldItem.key, url: oldItem.url } }).catch(() => null);
      }
      nextList[replaceIndex] = pendingItem;
    } else {
      nextList.push(pendingItem);
    }
    onChange(nextList);

    try {
      setBusy(true);
      const manipulated = await ImageManipulator.manipulateAsync(
        tempUri,
        asset.width && asset.width > 1280 ? [{ resize: { width: 1280 } }] : [],
        { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG }
      );

      const form = new FormData();
      form.append('file', {
        uri: manipulated.uri,
        name: `job_${Date.now()}.jpg`,
        type: 'image/jpeg',
      } as unknown as Blob);
      if (jobId) form.append('jobId', jobId);

      const res = await api.post('/uploads/job-image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const uploaded = res.data?.data as {
        url: string;
        key: string;
        mimeType?: string;
        sizeBytes?: number;
      };

      const updated = [...nextList];
      updated[targetIdx] = {
        ...pendingItem,
        url: uploaded.url,
        key: uploaded.key,
        width: manipulated.width,
        height: manipulated.height,
        mimeType: uploaded.mimeType || 'image/jpeg',
        sizeBytes: uploaded.sizeBytes,
        status: 'uploaded',
      };
      onChange(updated);
    } catch {
      const updated = [...nextList];
      updated[targetIdx] = {
        ...pendingItem,
        status: 'error',
        errorMsg: 'Upload failed. Tap Retry.',
      };
      onChange(updated);
    } finally {
      setBusy(false);
    }
  };

  const pickFromGallery = async (replaceIndex?: number) => {
    if (replaceIndex === undefined && items.length >= maxImages) {
      Alert.alert('Limit Reached', `You can upload up to ${maxImages} job photos.`);
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Allow gallery access to choose job photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: replaceIndex === undefined,
      selectionLimit: replaceIndex === undefined ? Math.max(1, maxImages - items.length) : 1,
    });
    if (result.canceled || !result.assets?.length) return;
    for (const asset of result.assets.slice(0, maxImages - items.length + (replaceIndex !== undefined ? 1 : 0))) {
      await processAndUpload(asset, replaceIndex);
    }
  };

  const captureFromCamera = async (replaceIndex?: number) => {
    if (replaceIndex === undefined && items.length >= maxImages) {
      Alert.alert('Limit Reached', `You can upload up to ${maxImages} job photos.`);
      return;
    }
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Allow camera access to capture workplace photos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.length) return;
    await processAndUpload(result.assets[0], replaceIndex);
  };

  const removeItem = (idx: number) => {
    const target = items[idx];
    if (target?.key) {
      api.delete('/uploads/job-image', { data: { key: target.key, url: target.url } }).catch(() => null);
    }
    const next = items.filter((_, i) => i !== idx);
    if (next.length > 0 && !next.some((x) => x.isCover)) {
      next[0] = { ...next[0], isCover: true };
    }
    onChange(next);
  };

  const setCover = (idx: number) => {
    onChange(items.map((it, i) => ({ ...it, isCover: i === idx })));
  };

  const updateDescription = (idx: number, description: string) => {
    onChange(items.map((it, i) => (i === idx ? { ...it, description } : it)));
  };

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        padding: 12,
        marginBottom: 14,
        backgroundColor: colors.background,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.secondary }}>Add Job Photos</Text>
        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>
          {items.length}/{maxImages} (Optional)
        </Text>
      </View>
      <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 17, marginBottom: 10 }}>
        Upload real photos of your workplace or the type of work. Help workers understand the opportunity before applying.
      </Text>

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: items.length ? 12 : 0 }}>
        <Pressable
          disabled={busy || items.length >= maxImages}
          onPress={() => pickFromGallery()}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.primary,
            alignItems: 'center',
            opacity: items.length >= maxImages ? 0.5 : 1,
          }}
        >
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>Choose from Gallery</Text>
        </Pressable>
        <Pressable
          disabled={busy || items.length >= maxImages}
          onPress={() => captureFromCamera()}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 10,
            backgroundColor: '#142B5E',
            alignItems: 'center',
            opacity: items.length >= maxImages ? 0.5 : 1,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>Take Photo</Text>
        </Pressable>
      </View>

      {items.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {items.map((item, idx) => (
            <View
              key={`${item.url}-${idx}`}
              style={{
                width: 170,
                marginRight: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: item.isCover ? colors.primary : colors.border,
                backgroundColor: colors.surface,
                padding: 8,
              }}
            >
              <View style={{ position: 'relative' }}>
                <Image
                  source={{ uri: item.localUri || item.url }}
                  style={{ width: '100%', height: 100, borderRadius: 8, backgroundColor: '#E2E8F0' }}
                  resizeMode="cover"
                />
                {item.status === 'uploading' && (
                  <View
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: 'rgba(15, 23, 42, 0.55)',
                      borderRadius: 8,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ActivityIndicator color="#FFFFFF" />
                    <Text style={{ color: '#FFFFFF', fontSize: 10, marginTop: 4, fontWeight: '700' }}>
                      Uploading...
                    </Text>
                  </View>
                )}
                {item.isCover && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 6,
                      left: 6,
                      backgroundColor: colors.primary,
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 6,
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '800' }}>COVER</Text>
                  </View>
                )}
              </View>

              {item.status === 'error' ? (
                <Pressable
                  onPress={() => pickFromGallery(idx)}
                  style={{ marginTop: 6, backgroundColor: colors.error, borderRadius: 6, paddingVertical: 4, alignItems: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>Retry Upload</Text>
                </Pressable>
              ) : null}

              <TextInput
                placeholder="Photo caption (optional)"
                placeholderTextColor={colors.textMuted}
                value={item.description || ''}
                onChangeText={(txt) => updateDescription(idx, txt)}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 6,
                  paddingHorizontal: 6,
                  paddingVertical: 4,
                  fontSize: 11,
                  color: colors.text,
                  marginTop: 6,
                }}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                {!item.isCover ? (
                  <Pressable onPress={() => setCover(idx)}>
                    <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '700' }}>Set Cover</Text>
                  </Pressable>
                ) : (
                  <Text style={{ fontSize: 11, color: colors.success, fontWeight: '700' }}>Primary</Text>
                )}
                <Pressable onPress={() => pickFromGallery(idx)}>
                  <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>Replace</Text>
                </Pressable>
                <Pressable onPress={() => removeItem(idx)}>
                  <Text style={{ fontSize: 11, color: colors.error, fontWeight: '700' }}>Remove</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};
