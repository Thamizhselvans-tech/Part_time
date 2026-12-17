import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function JobDetailsMobileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, t } = useAuth();
  const router = useRouter();
  const [job, setJob] = useState<Record<string, unknown> | null>(null);
  const [coverMessage, setCoverMessage] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/jobs/${id}`)
      .then((res) => setJob(res.data?.data?.job || null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleApply = async () => {
    setMsg('');
    try {
      await api.post(`/applications/jobs/${id}`, { coverMessage });
      setMsg('Application submitted!');
    } catch (err: unknown) {
      const m =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Could not apply';
      setMsg(m);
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <AnimatedButton title="← Back" variant="outline" onPress={() => router.back()} />
        <View style={{ height: 12 }} />
        <AnimatedCard>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{String(job.category)}</Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 4 }}>{String(job.title)}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 6 }}>
            {loc.area}, {loc.taluk}, {loc.district}, {loc.state} – {loc.pincode}
          </Text>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.secondary, marginTop: 12 }}>
            ₹{sal.min} / {String(job.salaryType)}
          </Text>
          <Text style={{ fontSize: 14, color: colors.text, marginTop: 12, lineHeight: 20 }}>
            {String(job.description)}
          </Text>
        </AnimatedCard>

        <AnimatedCard>
          {msg ? <Text style={{ color: colors.primary, fontWeight: '700', marginBottom: 10 }}>{msg}</Text> : null}
          <TextInput
            placeholder="Optional message to employer..."
            placeholderTextColor={colors.textMuted}
            value={coverMessage}
            onChangeText={setCoverMessage}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, color: colors.text, marginBottom: 12 }}
          />
          <AnimatedButton title={t.applyFree} onPress={handleApply} />
        </AnimatedCard>
      </ScrollView>
    </SafeAreaView>
  );
}
