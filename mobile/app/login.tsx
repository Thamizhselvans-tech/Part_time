import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { AnimatedButton, AnimatedCard } from '../src/components/MotionCards';

export default function LoginScreen() {
  const { login, logout, colors, t } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      const u = await login(email.trim(), password);
      if (u.role === 'admin') {
        await logout();
        setError('Admin accounts must use the WorkConnect Web Admin Portal.');
        return;
      }
      router.replace(u.role === 'employer' ? '/(employer)' : '/(worker)');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Invalid credentials';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center' }}>
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.secondary }}>{t.login}</Text>
          <Text style={{ fontSize: 14, color: colors.textMuted, marginTop: 4, marginBottom: 20 }}>
            {t.tagline}
          </Text>

          <AnimatedCard>
            {error ? (
              <Text style={{ color: colors.error, fontSize: 13, marginBottom: 12, fontWeight: '600' }}>
                {error}
              </Text>
            ) : null}

            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 }}>
              Email
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                padding: 12,
                color: colors.text,
                marginBottom: 14,
              }}
            />

            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 }}>
              Password
            </Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                padding: 12,
                color: colors.text,
                marginBottom: 18,
              }}
            />

            <AnimatedButton
              title={submitting ? 'Signing in...' : t.login}
              disabled={submitting}
              onPress={handleLogin}
            />
          </AnimatedCard>

          <View style={{ marginTop: 12 }}>
            <AnimatedButton
              title="Back to Role Selection"
              variant="outline"
              onPress={() => router.replace('/onboarding')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
