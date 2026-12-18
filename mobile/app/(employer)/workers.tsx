import React, { useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function EmployerWorkersScreen() {
  const { jobId: paramJobId } = useLocalSearchParams<{ jobId?: string }>();
  const { colors, t } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>(paramJobId || '');
  const [applicants, setApplicants] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [activeActionAppId, setActiveActionAppId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('750');
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    if (paramJobId) setSelectedJobId(paramJobId);
  }, [paramJobId]);

  const load = async (overrideJobId?: string) => {
    try {
      const jobsRes = await api.get('/jobs/mine', { params: { limit: 30 } });
      const myJobs = (jobsRes.data?.data?.items || []) as Array<Record<string, unknown>>;
      setJobs(myJobs);
      const targetId = overrideJobId || selectedJobId || (myJobs[0]?.id ? String(myJobs[0].id) : '');
      if (targetId && targetId !== selectedJobId) setSelectedJobId(targetId);
      if (!targetId) {
        setApplicants([]);
        return;
      }
      const res = await api.get(`/applications/job/${targetId}`);
      setApplicants(res.data?.data?.items || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load(selectedJobId);
  }, [selectedJobId]);

  const updateStatus = async (appId: string, status: string) => {
    setFeedback('');
    try {
      await api.patch(`/applications/${appId}/status`, { status });
      setFeedback(`Worker marked as ${status}`);
      load(selectedJobId);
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

  const markAttendance = async (workerId: string, status: 'present' | 'late' | 'absent') => {
    setFeedback('');
    try {
      await api.post('/operations/attendance', { jobId: selectedJobId, workerId, status });
      setFeedback(`Attendance marked: ${status.toUpperCase()}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Could not record attendance';
      setFeedback(msg);
    }
  };

  const recordPayment = async (workerId: string, paymentStatus: 'pending' | 'paid') => {
    setFeedback('');
    try {
      await api.post('/operations/transactions', {
        jobId: selectedJobId,
        workerId,
        amount: Number(payAmount) || 500,
        currency: 'INR',
        paymentStatus,
      });
      setFeedback(`Payment ₹${payAmount} recorded as ${paymentStatus.toUpperCase()}`);
      setActiveActionAppId(null);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Could not record payment';
      setFeedback(msg);
    }
  };

  const submitReview = async (workerId: string) => {
    setFeedback('');
    try {
      await api.post('/operations/reviews', {
        targetUserId: workerId,
        jobId: selectedJobId,
        rating,
        comment: reviewComment,
      });
      setFeedback('Worker review saved!');
      setReviewComment('');
      setActiveActionAppId(null);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Could not save review';
      setFeedback(msg);
    }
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
              load(selectedJobId);
            }}
          />
        }
      >
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 10 }}>
          {t.workers}
        </Text>

        {jobs.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {jobs.map((j) => {
              const jId = String(j.id);
              const active = jId === selectedJobId;
              return (
                <Pressable
                  key={jId}
                  onPress={() => setSelectedJobId(jId)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: 16,
                    marginRight: 8,
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFF' : colors.text }}>
                    {String(j.title)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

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
            const appId = String(a.id);
            const w = a.workerId as { id?: string; name?: string } | string;
            const wId = typeof w === 'object' ? String(w?.id || '') : String(w || '');
            const status = String(a.status);
            const canWhatsApp = ['shortlisted', 'accepted', 'confirmed'].includes(status);
            const isConfirmed = ['accepted', 'confirmed'].includes(status);

            return (
              <AnimatedCard key={appId}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {typeof w === 'object' ? w?.name : 'Worker'}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                  Status: {status.toUpperCase()}
                </Text>

                {wId ? (
                  <View style={{ marginTop: 8 }}>
                    <AnimatedButton
                      title="View Worker Profile"
                      variant="outline"
                      onPress={() => router.push(`/worker/${wId}`)}
                    />
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <AnimatedButton title="Accept" onPress={() => updateStatus(appId, 'accepted')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AnimatedButton title="Shortlist" variant="outline" onPress={() => updateStatus(appId, 'shortlisted')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AnimatedButton title="Reject" variant="outline" onPress={() => updateStatus(appId, 'rejected')} />
                  </View>
                </View>

                {canWhatsApp && (
                  <View style={{ marginTop: 8 }}>
                    <AnimatedButton title={t.contactWhatsapp} variant="secondary" onPress={() => openWhatsApp(appId)} />
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                      Opens WhatsApp outside WorkConnect.
                    </Text>
                  </View>
                )}

                {isConfirmed && wId ? (
                  <View style={{ marginTop: 10 }}>
                    <AnimatedButton
                      title={activeActionAppId === appId ? 'Hide Operations' : 'Attendance, Payment & Review'}
                      variant="outline"
                      onPress={() => setActiveActionAppId(activeActionAppId === appId ? null : appId)}
                    />
                  </View>
                ) : null}

                {activeActionAppId === appId && wId ? (
                  <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
                      {t.markAttendance.toUpperCase()}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                      {(['present', 'late', 'absent'] as const).map((att) => (
                        <View key={att} style={{ flex: 1 }}>
                          <AnimatedButton title={att.toUpperCase()} variant="outline" onPress={() => markAttendance(wId, att)} />
                        </View>
                      ))}
                    </View>

                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
                      {t.recordPayment.toUpperCase()} (INR)
                    </Text>
                    <TextInput
                      value={payAmount}
                      onChangeText={setPayAmount}
                      keyboardType="number-pad"
                      placeholder="Amount (INR)"
                      placeholderTextColor={colors.textMuted}
                      style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 8 }}
                    />
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                      <View style={{ flex: 1 }}>
                        <AnimatedButton title="Mark Paid" onPress={() => recordPayment(wId, 'paid')} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <AnimatedButton title="Save Pending" variant="outline" onPress={() => recordPayment(wId, 'pending')} />
                      </View>
                    </View>

                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
                      {t.rateAndReview.toUpperCase()}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Pressable
                          key={n}
                          onPress={() => setRating(n)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: rating >= n ? colors.warning : colors.background,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                        >
                          <Text style={{ fontWeight: '700', color: rating >= n ? '#FFF' : colors.text }}>{n}★</Text>
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      value={reviewComment}
                      onChangeText={setReviewComment}
                      placeholder="Feedback about worker..."
                      placeholderTextColor={colors.textMuted}
                      style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 8 }}
                    />
                    <AnimatedButton title="Submit Worker Review" onPress={() => submitReview(wId)} />
                  </View>
                ) : null}
              </AnimatedCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
