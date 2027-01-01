import React, { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard } from '../../src/components/MotionCards';
import { ClickableNotificationContent } from '../../src/components/ClickableNotificationContent';

export default function WorkerNotificationsScreen() {
  const { colors, t } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);

  const load = async () => {
    const res = await api.get('/notifications');
    setItems(res.data?.data?.items || []);
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    load();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 12 }}>
          {t.notifications}
        </Text>
        {items.length > 0 && (
          <AnimatedButton title="Mark All Read" variant="outline" onPress={markAllRead} />
        )}
        <Text style={{ height: 12 }} />
        {items.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>No notifications yet.</Text>
          </AnimatedCard>
        ) : (
          items.map((n) => (
            <AnimatedCard key={String(n.id)}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{String(n.title)}</Text>
              <ClickableNotificationContent
                message={String(n.message || '')}
                link={typeof n.link === 'string' ? n.link : undefined}
              />
            </AnimatedCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
