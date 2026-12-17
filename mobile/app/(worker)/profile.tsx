import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard } from '../../src/components/MotionCards';

export default function WorkerProfileScreen() {
  const { user, colors, t, lang, setLang, logout } = useAuth();
  const router = useRouter();
  const [earnings, setEarnings] = useState(0);
  const [attendanceCount, setAttendanceCount] = useState(0);

  useEffect(() => {
    Promise.all([
      api.get('/transactions').catch(() => null),
      api.get('/attendance').catch(() => null),
    ]).then(([txRes, attRes]) => {
      const txs = (txRes?.data?.data?.items || []) as Array<{ amount?: number; paymentStatus?: string }>;
      setEarnings(txs.filter((x) => x.paymentStatus === 'paid').reduce((s, x) => s + Number(x.amount || 0), 0));
      setAttendanceCount((attRes?.data?.data?.items || []).length);
    });
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 12 }}>
          {t.profile}
        </Text>

        <AnimatedCard>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{user?.name}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4 }}>{user?.email} · {user?.phone}</Text>
          <Text style={{ fontSize: 13, color: colors.primary, marginTop: 6, fontWeight: '600' }}>
            {user?.location?.area}, {user?.location?.taluk}, {user?.location?.district} – {user?.location?.pincode}
          </Text>
        </AnimatedCard>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <AnimatedCard style={{ flex: 1, marginBottom: 0 }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.success }}>₹{earnings}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>My Earnings</Text>
          </AnimatedCard>
          <AnimatedCard style={{ flex: 1, marginBottom: 0 }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.primary }}>{attendanceCount}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>Attendance Logs</Text>
          </AnimatedCard>
        </View>

        <AnimatedCard>
          <AnimatedButton
            title={`Language: ${lang === 'en' ? 'English (Switch to தமிழ்)' : 'தமிழ் (Switch to English)'}`}
            variant="outline"
            onPress={() => setLang(lang === 'en' ? 'ta' : 'en')}
          />
          <View style={{ height: 10 }} />
          <AnimatedButton
            title={t.logout}
            variant="secondary"
            onPress={async () => {
              await logout();
              router.replace('/onboarding');
            }}
          />
        </AnimatedCard>
      </ScrollView>
    </SafeAreaView>
  );
}
