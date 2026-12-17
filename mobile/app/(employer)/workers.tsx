import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function EmployerWorkersScreen() {
  const { jobId } = useLocalSearchParams<{ jobId?: string }>();
  const { colors, t } = useAuth();
  const router = useRouter();
  const [applicants, setApplicants] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      let targetJobId = jobId;
      if (!targetJobId) {
        const jobsRes = await api.get('/jobs/mine', { params: { limit: 1 } });
        targetJobId = jobsRes.data?.data?.items?.[0]?.id;
      }
      if (!targetJobId) {
        setApplicants([]);
        return;
      }
      const res = await api.get(`/applications/job/${targetJobId}`);
      setApplicants(res.data?.data?.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [jobId]);

  const updateStatus = async (appId: string, status: string) => {
    setFeedback('');
    try {
      await api.patch(`/applications/${appId}/status`, { status });
      setFeedback(`Worker marked as ${status}`);
      load();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Action failed';
      setFeedback(msg);
    }
  };

  const openWhatsApp = async (appId: string) => {
    setFeedback('');
    try {
      const res = await api.get(`/applications/${appId}/whatsapp-contact`);
      const { whatsappUrl, notice } = res.data.data;
      setFeedback(notice);
      await Linking.openURL(whatsappUrl);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'WhatsApp contact unavailable';
      setFeedback(msg);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 12 }}>
          {t.workers}
        </Text>
        {feedback ? (
          <Text style={{ color: colors.primary, fontWeight: '700', marginBottom: 10 }}>{feedback}</Text>
        ) : null}

        {loading ? (
          <SkeletonCard />
        ) : applicants.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>No applicants found for this job yet.</Text>
          </AnimatedCard>
        ) : (
          applicants.map((a) => {
            const w = a.workerId as { id?: string; name?: string } | string;
            const wId = typeof w === 'object' ? w?.id : String(w);
            const status = String(a.status);
            const canWhatsApp = ['shortlisted', 'accepted', 'confirmed'].includes(status);
            return (
              <AnimatedCard key={String(a.id)}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {typeof w === 'object' ? w?.name : 'Worker'}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                  Status: {status.toUpperCase()}
                </Text>
                {wId && (
                  <View style={{ marginTop: 8 }}>
                    <AnimatedButton
                      title="View Worker Profile"
                      variant="outline"
                      onPress={() => router.push(`/worker/${wId}`)}
                    />
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <AnimatedButton title="Accept" onPress={() => updateStatus(String(a.id), 'accepted')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AnimatedButton title="Shortlist" variant="outline" onPress={() => updateStatus(String(a.id), 'shortlisted')} />
                  </View>
                </View>
                {canWhatsApp && (
                  <View style={{ marginTop: 8 }}>
                    <AnimatedButton
                      title="Contact Worker on WhatsApp"
                      variant="secondary"
                      onPress={() => openWhatsApp(String(a.id))}
                    />
                  </View>
                )}
              </AnimatedCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
