import React, { useEffect, useState } from 'react';
import { Dimensions, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';
import { ConnectingOverlay, ConnectionAnimState } from '../../src/components/ConnectingOverlay';

export default function JobDetailsMobileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, t } = useAuth();
  const router = useRouter();
  const [job, setJob] = useState<Record<string, unknown> | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<string>('pending');
  const [coverMessage, setCoverMessage] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [connState, setConnState] = useState<ConnectionAnimState>('idle');
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get(`/jobs/${id}`),
      api.get('/profiles/worker/me').catch(() => null),
    ])
      .then(([jobRes, profRes]) => {
        setJob(jobRes.data?.data?.job || null);
        if (profRes?.data?.data?.profile?.verificationStatus) {
          setVerificationStatus(String(profRes.data.data.profile.verificationStatus));
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleApply = async () => {
    setMsg('');
    setError('');
    setSubmitting(true);
    setConnState('connecting');
    try {
      setConnState('synchronizing');
      await api.post(`/applications/jobs/${id}`, { coverMessage });
      setMsg('Application submitted! Track it in Applications.');
      setConnState('success');
      setTimeout(() => setConnState('idle'), 1100);
    } catch (err: unknown) {
      const m =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Could not apply';
      setError(m);
      setConnState('failure');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !job) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: 16 }}>
        <SkeletonCard />
      </SafeAreaView>
    );
  }

  const loc = (job.location as Record<string, string>) || {};
  const sal = (job.salary as { min?: number }) || {};
  const reqWorkers = Number(job.requiredWorkers || job.vacancies || 1);
  const accWorkers = Number(job.acceptedWorkers || 0);
  const slotsLeft = Math.max(0, reqWorkers - accWorkers);
  const employerObj = job.employerId as { id?: string; name?: string } | string;
  const employerId = typeof employerObj === 'object' ? employerObj?.id : String(employerObj || '');
  const isVerifiedWorker = verificationStatus === 'verified';
  const galleryImages = Array.isArray(job.images) ? (job.images as string[]).filter(Boolean) : [];
  const imageWidth = Dimensions.get('window').width - 64;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <AnimatedButton title="← Back" variant="outline" onPress={() => router.back()} />
        <View style={{ height: 12 }} />

        <AnimatedCard>
          {galleryImages.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
                {galleryImages.map((imgUrl, idx) => (
                  <Pressable key={`${imgUrl}-${idx}`} onPress={() => setPreviewUri(imgUrl)}>
                    <Image
                      source={{ uri: imgUrl }}
                      style={{
                        width: imageWidth,
                        height: 200,
                        borderRadius: 12,
                        marginRight: 8,
                        backgroundColor: '#E2E8F0',
                      }}
                      resizeMode="cover"
                    />
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                {galleryImages.length} photo{galleryImages.length > 1 ? 's' : ''} · Swipe or tap to view full size
              </Text>
            </View>
          )}
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
            {String(job.category)} · {String(job.matchingMode || 'area').toUpperCase()} MATCH
          </Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 4 }}>
            {String(job.title)}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 6 }}>
            {loc.area}, {loc.taluk}, {loc.district}, {loc.state} – {loc.pincode}
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.secondary }}>
              ₹{sal.min || 0} / {String(job.salaryType || 'daily')}
            </Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: slotsLeft > 0 ? colors.success : colors.error }}>
              {slotsLeft} / {reqWorkers} {t.slotsLeft}
            </Text>
          </View>
          {job.jobDate ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 6 }}>
              Date: {String(job.jobDate)} {job.startTime ? `· ${String(job.startTime)} - ${String(job.endTime || '')}` : ''}
            </Text>
          ) : null}
          <Text style={{ fontSize: 14, color: colors.text, marginTop: 12, lineHeight: 20 }}>
            {String(job.description)}
          </Text>

          {employerId ? (
            <View style={{ marginTop: 14 }}>
              <AnimatedButton
                title="View Employer & Business Profile"
                variant="outline"
                onPress={() => router.push(`/employer/${employerId}`)}
              />
            </View>
          ) : null}
        </AnimatedCard>

        <AnimatedCard>
          {!isVerifiedWorker && (
            <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12, marginBottom: 10 }}>
              Verification status: {verificationStatus.toUpperCase()}. Admin verification is required before applying.
            </Text>
          )}
          {msg ? <Text style={{ color: colors.success, fontWeight: '700', marginBottom: 10 }}>{msg}</Text> : null}
          {error ? <Text style={{ color: colors.error, fontWeight: '700', marginBottom: 10 }}>{error}</Text> : null}
          <TextInput
            placeholder="Optional message to employer..."
            placeholderTextColor={colors.textMuted}
            value={coverMessage}
            onChangeText={setCoverMessage}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, color: colors.text, marginBottom: 12 }}
          />
          <AnimatedButton
            title={submitting ? 'Submitting...' : t.applyFree}
            disabled={submitting || !isVerifiedWorker || slotsLeft === 0}
            onPress={handleApply}
          />
        </AnimatedCard>
      </ScrollView>
      <ConnectingOverlay
        visible={connState !== 'idle'}
        state={connState}
        errorMessage={error}
        onBack={() => setConnState('idle')}
        onRetry={handleApply}
      />
      <Modal visible={Boolean(previewUri)} transparent animationType="fade" onRequestClose={() => setPreviewUri(null)}>
        <Pressable
          onPress={() => setPreviewUri(null)}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16 }}
        >
          {previewUri ? (
            <Image source={{ uri: previewUri }} style={{ width: '100%', height: '75%' }} resizeMode="contain" />
          ) : null}
          <Text style={{ color: '#FFFFFF', marginTop: 14, fontWeight: '700' }}>Tap anywhere to close</Text>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
