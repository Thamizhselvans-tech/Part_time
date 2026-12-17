import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

export default function WorkerApplicationsScreen() {
  const { colors, t } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [waNotice, setWaNotice] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/applications/mine', { params: { limit: 50 } });
      setItems(res.data?.data?.items || []);
    } finally {
      setLoading(false);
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 12 }}>
          {t.applications}
        </Text>
        {waNotice ? (
          <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '600', marginBottom: 10 }}>
            {waNotice}
          </Text>
        ) : null}

        {loading ? (
          <SkeletonCard />
        ) : items.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>You have not applied to any jobs yet.</Text>
          </AnimatedCard>
        ) : (
          items.map((app) => {
            const job = app.jobId as { title?: string } | string;
            const status = String(app.status);
            const canWhatsApp = ['accepted', 'confirmed'].includes(status);
            return (
              <AnimatedCard key={String(app.id)}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {typeof job === 'object' ? job?.title : 'Job Listing'}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 4, marginBottom: 10 }}>
                  Status: {status.toUpperCase()}
                </Text>
                {canWhatsApp && (
                  <View style={{ marginBottom: 8 }}>
                    <AnimatedButton
                      title="Contact Employer on WhatsApp"
                      onPress={() => openWhatsApp(String(app.id))}
                    />
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                      Opens WhatsApp outside WorkConnect.
                    </Text>
                  </View>
                )}
                {!['withdrawn', 'rejected', 'accepted', 'confirmed'].includes(status) && (
                  <AnimatedButton title="Withdraw Application" variant="outline" onPress={() => withdraw(String(app.id))} />
                )}
              </AnimatedCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
