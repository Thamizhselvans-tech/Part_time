import React from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';

export default function SplashScreen() {
  const { user, loading, colors, t } = useAuth();

  if (!loading) {
    if (!user) return <Redirect href="/onboarding" />;
    if (user.role === 'employer') return <Redirect href="/(employer)" />;
    if (user.role === 'worker') return <Redirect href="/(worker)" />;
    return <Redirect href="/onboarding" />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}>
      <Image
        source={require('../assets/icon.png')}
        style={{ width: 96, height: 96, borderRadius: 24, marginBottom: 16 }}
      />
      <Text style={{ color: '#FFFFFF', fontSize: 32, fontWeight: '800' }}>{t.brand}</Text>
      <Text style={{ color: '#93C5FD', fontSize: 14, marginTop: 6 }}>{t.tagline}</Text>
      <ActivityIndicator color="#FFFFFF" style={{ marginTop: 24 }} />
    </View>
  );
}
