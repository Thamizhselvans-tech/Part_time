import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

const STATUS_FILTERS = ['all', 'open', 'filled', 'closed'] as const;

export default function EmployerJobsScreen() {
  const { colors, t } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [filter, setFilter] = useState<(typeof STATUS_FILTERS)[number]>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/jobs/mine', { params: { limit: 50 } });
      setJobs(res.data?.data?.items || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const closeJob = async (id: string) => {
    await api.delete(`/jobs/${id}`);
    load();
  };

  const filtered =
    filter === 'all'
      ? jobs
      : jobs.filter((j) => {
          const st = String(j.status || '');
          if (filter === 'open') return st === 'open' || st === 'active';
          return st === filter;
        });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 10 }}>
          {t.myJobs}
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {STATUS_FILTERS.map((f) => (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 16,
                marginRight: 8,
                backgroundColor: filter === f ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: filter === f ? '#FFF' : colors.text }}>
                {f.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? (
          <SkeletonCard />
        ) : filtered.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>No jobs found in this status.</Text>
          </AnimatedCard>
        ) : (
          filtered.map((j) => {
            const jId = String(j.id);
            const loc = (j.location as Record<string, string>) || {};
            return (
              <AnimatedCard key={jId}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{String(j.title)}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
                  {loc.area}, {loc.district} · {String(j.status).toUpperCase()} · {Number(j.acceptedWorkers || 0)}/
                  {Number(j.requiredWorkers || j.vacancies || 1)} workers
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <View style={{ flex: 1 }}>
                    <AnimatedButton
                      title="Applicants"
                      onPress={() => router.push(`/(employer)/workers?jobId=${jId}`)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AnimatedButton
                      title="Edit"
                      variant="outline"
                      onPress={() => router.push(`/(employer)/post-job?editId=${jId}`)}
                    />
                  </View>
                </View>
                {['open', 'active'].includes(String(j.status)) && (
                  <View style={{ marginTop: 8 }}>
                    <AnimatedButton title="Close Job" variant="outline" onPress={() => closeJob(jId)} />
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
