import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { POPULAR_CATEGORIES } from '../../src/constants/locations';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

interface JobRecord {
  id: string;
  title: string;
  category: string;
  salary: { min: number };
  salaryType: string;
  requiredWorkers?: number;
  acceptedWorkers?: number;
  location: { area?: string; taluk?: string; district: string; pincode: string };
}

export default function WorkerHomeScreen() {
  const { user, colors, t } = useAuth();
  const router = useRouter();
  const [available, setAvailable] = useState(true);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [appCount, setAppCount] = useState(0);
  const [confirmedCount, setConfirmedCount] = useState(0);
  const [verificationStatus, setVerificationStatus] = useState('pending');
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHome = async () => {
    try {
      const [jobsRes, appsRes, profRes] = await Promise.all([
        api.get('/jobs', { params: { limit: 6 } }),
        api.get('/applications/mine', { params: { limit: 50 } }),
        api.get('/profiles/worker/me').catch(() => null),
      ]);
      setJobs(jobsRes.data?.data?.items || []);
      const apps = (appsRes.data?.data?.items || []) as Array<{ status: string }>;
      setAppCount(apps.length);
      setConfirmedCount(apps.filter((a) => ['accepted', 'confirmed'].includes(a.status)).length);
      if (profRes?.data?.data?.profile) {
        if (profRes.data.data.profile.isAvailable !== undefined) {
          setAvailable(Boolean(profRes.data.data.profile.isAvailable));
        }
        setVerificationStatus(profRes.data.data.profile.verificationStatus || 'pending');
        setRejectionReason(profRes.data.data.profile.rejectionReason || '');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHome();
  }, []);

  const toggleAvailability = async (val: boolean) => {
    setAvailable(val);
    await api.put('/profiles/worker/me', { isAvailable: val }).catch(() => undefined);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadHome();
            }}
          />
        }
      >
        <Text style={{ fontSize: 13, color: colors.textMuted }}>{t.welcome},</Text>
        <Text style={{ fontSize: 24, fontWeight: '800', color: colors.secondary, marginBottom: 14 }}>
          {user?.name || 'Worker'}
        </Text>

        <AnimatedCard>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>VERIFICATION STATUS</Text>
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
                : 'Your profile is under review. You can browse jobs now and apply once verified.'}
            </Text>
          )}
        </AnimatedCard>

        <AnimatedCard>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{t.availableForWork}</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {user?.location?.area}, {user?.location?.district}
              </Text>
            </View>
            <Switch value={available} onValueChange={toggleAvailability} trackColor={{ true: colors.primary }} />
          </View>
        </AnimatedCard>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <AnimatedCard style={{ flex: 1, marginBottom: 0 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: colors.primary }}>{appCount}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>Applications</Text>
          </AnimatedCard>
          <AnimatedCard style={{ flex: 1, marginBottom: 0 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: colors.success }}>{confirmedCount}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>Confirmed Jobs</Text>
          </AnimatedCard>
        </View>

        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 8, marginBottom: 8 }}>
          Popular Categories
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          {POPULAR_CATEGORIES.map((cat) => (
            <View
              key={cat}
              style={{
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                paddingHorizontal: 14,
                paddingVertical: 8,
                marginRight: 8,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>{cat}</Text>
            </View>
          ))}
        </ScrollView>

        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 10 }}>
          Matching Jobs Near You
        </Text>

        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : jobs.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>No open jobs matching your area right now.</Text>
          </AnimatedCard>
        ) : (
          jobs.map((job, idx) => {
            const req = job.requiredWorkers || 1;
            const acc = job.acceptedWorkers || 0;
            return (
              <AnimatedCard key={job.id} delay={idx * 40}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>{job.category}</Text>
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text, marginTop: 4 }}>{job.title}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
                  {job.location?.area}, {job.location?.taluk}, {job.location?.district} – {job.location?.pincode}
                </Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 10 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.secondary }}>
                    ₹{job.salary?.min} / {job.salaryType}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.success, fontWeight: '600' }}>
                    {Math.max(0, req - acc)} of {req} slots open
                  </Text>
                </View>
                <AnimatedButton title={t.applyFree} onPress={() => router.push(`/job/${job.id}`)} />
              </AnimatedCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
