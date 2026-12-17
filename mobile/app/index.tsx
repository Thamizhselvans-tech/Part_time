import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';

export default function SplashScreen() {
  const { user, loading, colors, t } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/onboarding');
    } else if (user.role === 'employer') {
      router.replace('/(employer)');
    } else if (user.role === 'worker') {
      router.replace('/(worker)');
    } else {
      router.replace('/onboarding');
    }
  }, [loading, user]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFFFFF', fontSize: 32, fontWeight: '800' }}>{t.brand}</Text>
      <Text style={{ color: '#93C5FD', fontSize: 14, marginTop: 6 }}>{t.tagline}</Text>
      <ActivityIndicator color="#FFFFFF" style={{ marginTop: 24 }} />
    </View>
  );
}
