import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function EmployerHomeScreen() {
  const { user, colors, t } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [verificationStatus, setVerificationStatus] = useState('pending');
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [jobsRes, profRes] = await Promise.all([
        api.get('/jobs/mine', { params: { limit: 50 } }),
        api.get('/profiles/employer/me').catch(() => null),
      ]);
      setJobs(jobsRes.data?.data?.items || []);
      if (profRes?.data?.data?.profile) {
        setVerificationStatus(profRes.data.data.profile.verificationStatus || 'pending');
        setRejectionReason(profRes.data.data.profile.rejectionReason || '');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const activeJobs = jobs.filter((j) => ['open', 'active'].includes(String(j.status))).length;
  const filledJobs = jobs.filter((j) => j.status === 'filled').length;
  const confirmedWorkers = jobs.reduce((sum, j) => sum + Number(j.acceptedWorkers || 0), 0);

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
        <Text style={{ fontSize: 13, color: colors.textMuted }}>{t.welcome},</Text>
        <Text style={{ fontSize: 24, fontWeight: '800', color: colors.secondary, marginBottom: 14 }}>
          {user?.name || 'Employer'}
        </Text>

        <AnimatedCard>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>BUSINESS VERIFICATION</Text>
          <Text
            style={{
              fontSize: 16,
              fontWeight: '800',
              marginTop: 4,
              color:
                verificationStatus === 'verified'
                  ? colors.success
                  : verificationStatus === 'rejected'
                  ? colors.error
                  : colors.warning,
            }}
          >
            {verificationStatus.toUpperCase()}
          </Text>
          {verificationStatus !== 'verified' && (
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
              {verificationStatus === 'rejected'
                ? `Reason: ${rejectionReason || 'Rejected by admin'}`
                : 'Complete your business profile. Job posting unlocks after admin verification.'}
            </Text>
          )}
        </AnimatedCard>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          {[
            { label: 'Total Jobs', val: jobs.length, color: colors.secondary },
            { label: 'Active Jobs', val: activeJobs, color: colors.primary },
            { label: 'Filled Jobs', val: filledJobs, color: colors.success },
            { label: 'Confirmed Workers', val: confirmedWorkers, color: colors.warning },
          ].map((s) => (
            <AnimatedCard key={s.label} style={{ width: '48%', marginBottom: 0 }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: s.color }}>{s.val}</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>{s.label}</Text>
            </AnimatedCard>
          ))}
        </View>

        <AnimatedButton title="+ Post a New Job" onPress={() => router.push('/(employer)/post-job')} />

        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 18, marginBottom: 10 }}>
          Recent Job Activity
        </Text>

        {loading ? (
          <SkeletonCard />
        ) : jobs.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>No jobs posted yet. Tap Post a New Job above!</Text>
          </AnimatedCard>
        ) : (
          jobs.slice(0, 5).map((j) => (
            <AnimatedCard key={String(j.id)}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{String(j.title)}</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
                Status: {String(j.status).toUpperCase()} · Confirmed: {Number(j.acceptedWorkers || 0)}/{Number(j.requiredWorkers || j.vacancies || 1)}
              </Text>
            </AnimatedCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
