import React, { useRef, useState } from 'react';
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
import { getAccessToken, getApiBaseUrl } from '../lib/api';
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
  const itemsRef = useRef<JobImageItem[]>(items);
  itemsRef.current = items;

  const commitItems = (next: JobImageItem[]) => {
    itemsRef.current = next;
    onChange(next);
  };

  const uploadWithFetch = async (uri: string): Promise<{
    url: string;
    key: string;
    mimeType?: string;
    sizeBytes?: number;
  }> => {
    const form = new FormData();
    form.append('file', {
      uri,
      name: `job_${Date.now()}.jpg`,
      type: 'image/jpeg',
    } as unknown as Blob);
    if (jobId) form.append('jobId', jobId);

    const token = getAccessToken();
    const res = await fetch(`${getApiBaseUrl()}/uploads/job-image`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error?.message || `Upload failed (${res.status})`);
    }
    return json.data;
  };

  const deleteRemoteKey = async (key?: string, url?: string) => {
    if (!key) return;
    const token = getAccessToken();
    await fetch(`${getApiBaseUrl()}/uploads/job-image`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ key, url }),
    }).catch(() => null);
  };

  const processAndUpload = async (asset: ImagePicker.ImagePickerAsset, replaceIndex?: number) => {
    if (asset.width && asset.height && (asset.width < 200 || asset.height < 200)) {
      Alert.alert('Image too small', 'Please select a clear photo at least 200×200 pixels.');
      return;
    }

    const current = [...itemsRef.current];
    const tempUri = asset.uri;
    const isFirst = current.length === 0 && replaceIndex === undefined;
    const pendingItem: JobImageItem = {
      url: tempUri,
      localUri: tempUri,
      isCover: replaceIndex !== undefined ? current[replaceIndex]?.isCover : isFirst,
      description: replaceIndex !== undefined ? current[replaceIndex]?.description : '',
      width: asset.width,
      height: asset.height,
      status: 'uploading',
    };

    const targetIdx = replaceIndex !== undefined ? replaceIndex : current.length;
    if (replaceIndex !== undefined) {
      const oldItem = current[replaceIndex];
      if (oldItem?.key) void deleteRemoteKey(oldItem.key, oldItem.url);
      current[replaceIndex] = pendingItem;
    } else {
      current.push(pendingItem);
    }
    commitItems(current);

    try {
      setBusy(true);
      const manipulated = await ImageManipulator.manipulateAsync(
        tempUri,
        asset.width && asset.width > 1280 ? [{ resize: { width: 1280 } }] : [],
        { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG }
      );

      const uploaded = await uploadWithFetch(manipulated.uri);
      const updated = [...itemsRef.current];
      if (updated[targetIdx]) {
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
        commitItems(updated);
      }
    } catch (err: unknown) {
      const updated = [...itemsRef.current];
      if (updated[targetIdx]) {
        updated[targetIdx] = {
          ...pendingItem,
          status: 'error',
          errorMsg: err instanceof Error ? err.message : 'Upload failed. Tap Retry.',
        };
        commitItems(updated);
      }
    } finally {
      setBusy(false);
    }
  };

  const retryUpload = async (idx: number) => {
    const item = itemsRef.current[idx];
    if (!item?.localUri) {
      await pickFromGallery(idx);
      return;
    }
    const updated = [...itemsRef.current];
    updated[idx] = { ...item, status: 'uploading', errorMsg: undefined };
    commitItems(updated);
    try {
      setBusy(true);
      const manipulated = await ImageManipulator.manipulateAsync(
        item.localUri,
        item.width && item.width > 1280 ? [{ resize: { width: 1280 } }] : [],
        { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG }
      );
      const uploaded = await uploadWithFetch(manipulated.uri);
      const next = [...itemsRef.current];
      if (next[idx]) {
        next[idx] = {
          ...item,
          url: uploaded.url,
          key: uploaded.key,
          mimeType: uploaded.mimeType || 'image/jpeg',
          sizeBytes: uploaded.sizeBytes,
          status: 'uploaded',
          errorMsg: undefined,
        };
        commitItems(next);
      }
    } catch (err: unknown) {
      const next = [...itemsRef.current];
      if (next[idx]) {
        next[idx] = {
          ...item,
          status: 'error',
          errorMsg: err instanceof Error ? err.message : 'Upload failed. Tap Retry.',
        };
        commitItems(next);
      }
    } finally {
      setBusy(false);
    }
  };

  const pickFromGallery = async (replaceIndex?: number) => {
    if (replaceIndex === undefined && itemsRef.current.length >= maxImages) {
      Alert.alert('Limit Reached', `You can upload up to ${maxImages} job photos.`);
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Allow gallery access in Settings to choose job photos.');
        return;
      }
      const remaining = Math.max(1, maxImages - itemsRef.current.length);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsMultipleSelection: replaceIndex === undefined,
        selectionLimit: replaceIndex === undefined ? remaining : 1,
      });
      if (result.canceled || !result.assets?.length) return;
      const toProcess =
        replaceIndex !== undefined ? result.assets.slice(0, 1) : result.assets.slice(0, remaining);
      for (const asset of toProcess) {
        await processAndUpload(asset, replaceIndex);
      }
    } catch (err: unknown) {
      Alert.alert('Gallery Error', err instanceof Error ? err.message : 'Could not open gallery');
    }
  };

  const captureFromCamera = async (replaceIndex?: number) => {
    if (replaceIndex === undefined && itemsRef.current.length >= maxImages) {
      Alert.alert('Limit Reached', `You can upload up to ${maxImages} job photos.`);
      return;
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Allow camera access in Settings to capture workplace photos.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.length) return;
      await processAndUpload(result.assets[0], replaceIndex);
    } catch (err: unknown) {
      Alert.alert('Camera Error', err instanceof Error ? err.message : 'Could not open camera');
    }
  };

  const removeItem = (idx: number) => {
    const target = itemsRef.current[idx];
    if (target?.key) void deleteRemoteKey(target.key, target.url);
    const next = itemsRef.current.filter((_, i) => i !== idx);
    if (next.length > 0 && !next.some((x) => x.isCover)) {
      next[0] = { ...next[0], isCover: true };
    }
    commitItems(next);
  };

  const setCover = (idx: number) => {
    commitItems(itemsRef.current.map((it, i) => ({ ...it, isCover: i === idx })));
  };

  const updateDescription = (idx: number, description: string) => {
    commitItems(itemsRef.current.map((it, i) => (i === idx ? { ...it, description } : it)));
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
                  onPress={() => retryUpload(idx)}
                  style={{ marginTop: 6, backgroundColor: colors.error, borderRadius: 6, paddingVertical: 4, alignItems: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
                    {item.errorMsg || 'Retry Upload'}
                  </Text>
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
