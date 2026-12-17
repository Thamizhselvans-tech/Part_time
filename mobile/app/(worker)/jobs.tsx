import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function WorkerJobsScreen() {
  const { colors, t } = useAuth();
  const router = useRouter();
  const [keyword, setKeyword] = useState('');
  const [area, setArea] = useState('');
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const search = async () => {
    setLoading(true);
    try {
      const res = await api.get('/jobs', {
        params: { keyword: keyword || undefined, area: area || undefined, limit: 25 },
      });
      setJobs(res.data?.data?.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    search();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 12 }}>
          {t.findJobs}
        </Text>
        <AnimatedCard>
          <TextInput
            placeholder="Keyword (e.g. Waiter, Electrician)"
            placeholderTextColor={colors.textMuted}
            value={keyword}
            onChangeText={setKeyword}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 10 }}
          />
          <TextInput
            placeholder="Area or Pincode"
            placeholderTextColor={colors.textMuted}
            value={area}
            onChangeText={setArea}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 10 }}
          />
          <AnimatedButton title="Search Jobs" onPress={search} />
        </AnimatedCard>

        {loading ? (
          <SkeletonCard />
        ) : jobs.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>No jobs found for those filters.</Text>
          </AnimatedCard>
        ) : (
          jobs.map((j) => {
            const loc = (j.location as Record<string, string>) || {};
            const sal = (j.salary as { min?: number }) || {};
            return (
              <AnimatedCard key={String(j.id)}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{String(j.title)}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
                  {loc.area}, {loc.district} – {loc.pincode}
                </Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginBottom: 10 }}>
                  <Text style={{ fontWeight: '700', color: colors.primary }}>₹{sal.min} / {String(j.salaryType)}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{String(j.jobType)}</Text>
                </View>
                <AnimatedButton title="View & Apply" variant="outline" onPress={() => router.push(`/job/${String(j.id)}`)} />
              </AnimatedCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
