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
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/profiles/employer/${id}`).catch(() => null),
      api.get('/operations/reviews', { params: { targetUserId: id, limit: 20 } }).catch(() => null),
    ])
      .then(([profRes, revRes]) => {
        setProfile(profRes?.data?.data?.profile || null);
        setReviews(revRes?.data?.data?.items || []);
        setAvgRating(Number(revRes?.data?.data?.avgRating || 0));
      })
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
            {String(profile.businessName || profile.companyName || 'Business')}
          </Text>
          {profile.businessType ? (
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary, marginTop: 2 }}>
              {String(profile.businessType)}
            </Text>
          ) : null}
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 6 }}>
            {loc.area}, {loc.taluk}, {loc.district} – {loc.pincode}
          </Text>
          {profile.businessAddress ? (
            <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4 }}>
              {String(profile.businessAddress)}
            </Text>
          ) : null}
          {profile.description ? (
            <Text style={{ fontSize: 14, color: colors.text, marginTop: 12 }}>{String(profile.description)}</Text>
          ) : null}
        </AnimatedCard>

        <AnimatedCard>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.secondary, marginBottom: 8 }}>
            Ratings & Reviews {avgRating > 0 ? `(${avgRating} ★)` : ''}
          </Text>
          {reviews.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>No reviews yet.</Text>
          ) : (
            reviews.map((r) => (
              <View key={String(r.id)} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ fontWeight: '700', color: colors.warning }}>{'★'.repeat(Number(r.rating || 5))}</Text>
                <Text style={{ color: colors.text, fontSize: 13, marginTop: 2 }}>{String(r.comment || '')}</Text>
              </View>
            ))
          )}
        </AnimatedCard>
      </ScrollView>
    </SafeAreaView>
  );
}
