import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function WorkerHiringDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/profiles/worker/${id}`)
      .then((res) => setProfile(res.data?.data?.profile || null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading || !profile) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: 16 }}>
        <SkeletonCard />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <AnimatedButton title="← Back" variant="outline" onPress={() => router.back()} />
        <View style={{ height: 12 }} />
        <AnimatedCard>
          <Text style={{ fontSize: 12, fontWeight: '700', color: profile.verificationStatus === 'verified' ? colors.success : colors.warning }}>
            {profile.verificationStatus === 'verified' ? 'VERIFIED WORKER' : String(profile.verificationStatus || 'pending').toUpperCase()}
          </Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 4 }}>
            {String(profile.name || 'Worker')}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 6 }}>
            Available: {profile.isAvailable ? 'Yes' : 'No'}
          </Text>
          {Array.isArray(profile.skills) && profile.skills.length > 0 && (
            <Text style={{ fontSize: 13, color: colors.text, marginTop: 10 }}>
              Skills: {profile.skills.join(', ')}
            </Text>
          )}
        </AnimatedCard>
      </ScrollView>
    </SafeAreaView>
  );
}
