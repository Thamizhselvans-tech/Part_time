import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { AuthProvider, useAuth } from '../src/context/AuthContext';

const OfflineBanner: React.FC = () => {
  const { t, colors } = useAuth();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setOffline(state.isConnected === false);
    });
    return () => unsub();
  }, []);

  if (!offline) return null;
  return (
    <View style={{ backgroundColor: colors.error, paddingVertical: 6, paddingHorizontal: 12 }}>
      <Text style={{ color: '#FFFFFF', textAlign: 'center', fontSize: 12, fontWeight: '600' }}>
        {t.offline}
      </Text>
    </View>
  );
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <OfflineBanner />
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
