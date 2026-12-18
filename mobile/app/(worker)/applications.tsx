import React, { useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

const STATUS_TABS = ['all', 'applied', 'shortlisted', 'accepted', 'confirmed', 'rejected'] as const;

export default function WorkerApplicationsScreen() {
  const { colors, t } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [filter, setFilter] = useState<(typeof STATUS_TABS)[number]>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [waNotice, setWaNotice] = useState('');
  const [reviewAppId, setReviewAppId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/applications/mine', { params: { limit: 50 } });
      setItems(res.data?.data?.items || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const withdraw = async (id: string) => {
    await api.post(`/applications/${id}/withdraw`);
    load();
  };

  const openWhatsApp = async (appId: string) => {
    setWaNotice('');
    try {
      const res = await api.get(`/applications/${appId}/whatsapp-contact`);
      const { whatsappUrl, notice } = res.data.data;
      setWaNotice(notice);
      await Linking.openURL(whatsappUrl);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'WhatsApp contact is not available yet.';
      setWaNotice(msg);
    }
  };

  const submitReview = async (app: Record<string, unknown>) => {
    const job = app.jobId as { id?: string; employerId?: string | { id?: string } } | string;
    const jobId = typeof job === 'object' ? String(job?.id || '') : String(job || '');
    const rawEmp = app.employerId || (typeof job === 'object' ? job?.employerId : '');
    const targetUserId = typeof rawEmp === 'object' ? String((rawEmp as { id?: string })?.id || '') : String(rawEmp || '');
    if (!jobId || !targetUserId) {
      setWaNotice('Missing job or employer reference for review.');
      return;
    }
    try {
      await api.post('/operations/reviews', { targetUserId, jobId, rating, comment });
      setWaNotice('Review submitted. Thank you!');
      setReviewAppId(null);
      setComment('');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Could not submit review.';
      setWaNotice(msg);
    }
  };

  const filtered = filter === 'all' ? items : items.filter((a) => String(a.status) === filter);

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
          {t.applications}
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {STATUS_TABS.map((tab) => (
            <Pressable
              key={tab}
              onPress={() => setFilter(tab)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 16,
                marginRight: 8,
                backgroundColor: filter === tab ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: filter === tab ? '#FFF' : colors.text }}>
                {tab.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {waNotice ? (
          <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700', marginBottom: 10 }}>
            {waNotice}
          </Text>
        ) : null}

        {loading ? (
          <SkeletonCard />
        ) : filtered.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>No applications in this status.</Text>
          </AnimatedCard>
        ) : (
          filtered.map((app) => {
            const appId = String(app.id);
            const job = app.jobId as { title?: string } | string;
            const status = String(app.status);
            const canWhatsApp = ['accepted', 'confirmed'].includes(status);
            const steps = ['applied', 'shortlisted', 'accepted', 'confirmed'];
            const currentIdx = steps.indexOf(status);

            return (
              <AnimatedCard key={appId}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {typeof job === 'object' ? job?.title : 'Job Listing'}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 4, marginBottom: 8 }}>
                  Status: {status.toUpperCase()}
                </Text>

                {currentIdx >= 0 && (
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                    {steps.map((s, idx) => (
                      <View key={s} style={{ flex: 1 }}>
                        <View
                          style={{
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: idx <= currentIdx ? colors.primary : colors.border,
                          }}
                        />
                        <Text style={{ fontSize: 10, color: idx <= currentIdx ? colors.primary : colors.textMuted, marginTop: 3 }}>
                          {s}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {canWhatsApp && (
                  <View style={{ marginBottom: 8 }}>
                    <AnimatedButton title={t.contactWhatsapp} onPress={() => openWhatsApp(appId)} />
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                      Opens WhatsApp outside WorkConnect.
                    </Text>
                    <View style={{ height: 8 }} />
                    <AnimatedButton
                      title={t.rateAndReview}
                      variant="outline"
                      onPress={() => setReviewAppId(reviewAppId === appId ? null : appId)}
                    />
                  </View>
                )}

                {reviewAppId === appId && (
                  <View style={{ marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                      Rate Employer (1–5 Stars)
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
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
                      placeholder="Write a brief review..."
                      placeholderTextColor={colors.textMuted}
                      value={comment}
                      onChangeText={setComment}
                      style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 10 }}
                    />
                    <AnimatedButton title="Submit Review" onPress={() => submitReview(app)} />
                  </View>
                )}

                {!['withdrawn', 'rejected', 'accepted', 'confirmed'].includes(status) && (
                  <AnimatedButton title="Withdraw Application" variant="outline" onPress={() => withdraw(appId)} />
                )}
              </AnimatedCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
