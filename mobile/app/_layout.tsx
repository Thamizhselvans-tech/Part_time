import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from '../src/context/AuthContext';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#F8FAFC' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#DC2626', marginBottom: 8 }}>
            WorkConnect Error
          </Text>
          <Text style={{ fontSize: 13, color: '#0F172A', textAlign: 'center' }}>
            {this.state.error.message}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const OfflineBanner: React.FC = () => {
  const { t, colors } = useAuth();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    try {
      const unsub = NetInfo.addEventListener((state) => {
        setOffline(state.isConnected === false);
      });
      return () => unsub();
    } catch {
      return undefined;
    }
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
  useFonts(Ionicons.font);

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <AuthProvider>
          <OfflineBanner />
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
        </AuthProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}
