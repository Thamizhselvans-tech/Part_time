import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function EmployerPublicDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/profiles/employer/${id}`)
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

  const loc = (profile.location as Record<string, string>) || {};
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <AnimatedButton title="← Back" variant="outline" onPress={() => router.back()} />
        <View style={{ height: 12 }} />
        <AnimatedCard>
          <Text style={{ fontSize: 12, fontWeight: '700', color: profile.verificationStatus === 'verified' ? colors.success : colors.warning }}>
            {profile.verificationStatus === 'verified' ? 'VERIFIED EMPLOYER' : String(profile.verificationStatus || 'pending').toUpperCase()}
          </Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 4 }}>
            {String(profile.businessName || profile.companyName)}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 6 }}>
            {loc.area}, {loc.taluk}, {loc.district} – {loc.pincode}
          </Text>
          {profile.description ? (
            <Text style={{ fontSize: 14, color: colors.text, marginTop: 12 }}>{String(profile.description)}</Text>
          ) : null}
        </AnimatedCard>
      </ScrollView>
    </SafeAreaView>
  );
}
