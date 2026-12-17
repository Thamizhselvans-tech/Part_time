import React, { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function EmployerJobsScreen() {
  const { colors, t } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/jobs/mine', { params: { limit: 50 } });
      setJobs(res.data?.data?.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const closeJob = async (id: string) => {
    await api.delete(`/jobs/${id}`);
    load();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 12 }}>
          {t.myJobs}
        </Text>
        {loading ? (
          <SkeletonCard />
        ) : jobs.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>No jobs posted yet.</Text>
          </AnimatedCard>
        ) : (
          jobs.map((j) => (
            <AnimatedCard key={String(j.id)}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{String(j.title)}</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4, marginBottom: 10 }}>
                {String(j.jobType)} · {String(j.status).toUpperCase()} · {Number(j.acceptedWorkers || 0)}/{Number(j.requiredWorkers || 1)} workers
              </Text>
              <AnimatedButton
                title="View Applicants"
                onPress={() => router.push(`/(employer)/workers?jobId=${String(j.id)}`)}
              />
              {['open', 'active'].includes(String(j.status)) && (
                <>
                  <Text style={{ height: 8 }} />
                  <AnimatedButton title="Close Job" variant="outline" onPress={() => closeJob(String(j.id))} />
                </>
              )}
            </AnimatedCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
