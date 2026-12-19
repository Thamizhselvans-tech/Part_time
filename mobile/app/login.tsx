import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import axios from 'axios';
import { useAuth } from '../src/context/AuthContext';
import { extractApiError, getApiBaseUrl, setApiBaseUrl } from '../src/lib/api';
import { AnimatedButton, AnimatedCard } from '../src/components/MotionCards';

const FIREBASE_API_KEY =
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDazIs98OKd2KJG6MdsSvUIxnY0qEDCFmg';
const AUTH_EMULATOR_URL = process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;

const normalizeIndianPhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  return raw.startsWith('+') ? raw : `+${digits}`;
};

export default function LoginScreen() {
  const { login, loginWithFirebaseIdToken, logout, colors, t } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [sessionInfo, setSessionInfo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());

  const routeAfterAuth = async (role: string) => {
    if (role === 'admin') {
      await logout();
      setError('Admin accounts must use the WorkConnect Web Admin Portal.');
      return;
    }
    router.replace(role === 'employer' ? '/(employer)' : '/(worker)');
  };

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    const formatted = normalizeIndianPhone(phone);
    if (!/^\+\d{10,15}$/.test(formatted)) {
      setError('Enter a valid 10-digit Indian mobile number (+91...)');
      return;
    }
    setSubmitting(true);
    try {
      const baseUrl = AUTH_EMULATOR_URL
        ? `${AUTH_EMULATOR_URL}/identitytoolkit.googleapis.com/v1`
        : 'https://identitytoolkit.googleapis.com/v1';
      const res = await axios.post(`${baseUrl}/accounts:sendVerificationCode?key=${FIREBASE_API_KEY}`, {
        phoneNumber: formatted,
      });
      setSessionInfo(res.data?.sessionInfo || '');
      setInfo(`OTP sent to ${formatted}. Enter the 6-digit verification code.`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ||
        'OTP request requires Firebase Auth Emulator or Play Integrity / reCAPTCHA on device. You can also sign in with Email.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    if (!sessionInfo || otp.trim().length < 6) {
      setError('Enter the 6-digit OTP sent to your phone.');
      return;
    }
    setSubmitting(true);
    try {
      const baseUrl = AUTH_EMULATOR_URL
        ? `${AUTH_EMULATOR_URL}/identitytoolkit.googleapis.com/v1`
        : 'https://identitytoolkit.googleapis.com/v1';
      const res = await axios.post(`${baseUrl}/accounts:signInWithPhoneNumber?key=${FIREBASE_API_KEY}`, {
        sessionInfo,
        code: otp.trim(),
      });
      const idToken = res.data?.idToken as string;
      if (!idToken) throw new Error('No Firebase ID token returned');
      const u = await loginWithFirebaseIdToken(idToken);
      await routeAfterAuth(u.role);
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { error?: { message?: string } } } })?.response
        ?.data?.error?.message;
      setError(apiMsg || 'Invalid OTP or account not registered yet. Please register first.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      const u = await login(email.trim(), password);
      await routeAfterAuth(u.role);
    } catch (err: unknown) {
      setError(extractApiError(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    color: colors.text,
    marginBottom: 14,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center' }}>
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.secondary }}>{t.login}</Text>
          <Text style={{ fontSize: 14, color: colors.textMuted, marginTop: 4, marginBottom: 16 }}>
            {t.tagline}
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
            {(
              [
                { key: 'phone', label: t.phoneOtpLogin },
                { key: 'email', label: t.emailLogin },
              ] as const
            ).map((tab) => (
              <Pressable
                key={tab.key}
                onPress={() => {
                  setMode(tab.key);
                  setError('');
                }}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: mode === tab.key ? colors.primary : colors.border,
                  backgroundColor: mode === tab.key ? `${colors.primary}15` : colors.surface,
                  alignItems: 'center',
                }}
              >
                <Text
                  style={{
                    fontWeight: '700',
                    fontSize: 13,
                    color: mode === tab.key ? colors.primary : colors.textMuted,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <AnimatedCard>
            {error ? (
              <Text style={{ color: colors.error, fontSize: 13, marginBottom: 12, fontWeight: '600' }}>
                {error}
              </Text>
            ) : null}
            {info ? (
              <Text style={{ color: colors.success, fontSize: 13, marginBottom: 12, fontWeight: '600' }}>
                {info}
              </Text>
            ) : null}

            {mode === 'phone' ? (
              <>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 }}>
                  Phone Number (+91)
                </Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder="+919876543210"
                  placeholderTextColor={colors.textMuted}
                  style={inputStyle}
                />
                {sessionInfo ? (
                  <>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 }}>
                      6-Digit OTP
                    </Text>
                    <TextInput
                      value={otp}
                      onChangeText={setOtp}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="123456"
                      placeholderTextColor={colors.textMuted}
                      style={inputStyle}
                    />
                    <AnimatedButton
                      title={submitting ? 'Verifying...' : t.verifyOtp}
                      disabled={submitting}
                      onPress={handleVerifyOtp}
                    />
                  </>
                ) : (
                  <AnimatedButton
                    title={submitting ? 'Sending OTP...' : t.sendOtp}
                    disabled={submitting}
                    onPress={handleSendOtp}
                  />
                )}
              </>
            ) : (
              <>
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
                  style={inputStyle}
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
                  style={inputStyle}
                />

                <AnimatedButton
                  title={submitting ? 'Signing in...' : t.login}
                  disabled={submitting}
                  onPress={handleEmailLogin}
                />
              </>
            )}
          </AnimatedCard>

          <View style={{ marginTop: 12, gap: 10 }}>
            <AnimatedButton
              title={t.register}
              variant="outline"
              onPress={() => router.push('/register')}
            />
            <AnimatedButton
              title="Back to Role Selection"
              variant="outline"
              onPress={() => router.replace('/onboarding')}
            />
            <Pressable onPress={() => setShowServerConfig(!showServerConfig)} style={{ paddingVertical: 6, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                Server: {getApiBaseUrl()} (Tap to change)
              </Text>
            </Pressable>
            {showServerConfig && (
              <AnimatedCard>
                <TextInput
                  value={serverUrl}
                  onChangeText={setServerUrl}
                  autoCapitalize="none"
                  placeholder="http://127.0.0.1:5000/api/v1"
                  placeholderTextColor={colors.textMuted}
                  style={inputStyle}
                />
                <AnimatedButton
                  title="Save Server URL"
                  variant="outline"
                  onPress={async () => {
                    await setApiBaseUrl(serverUrl);
                    setShowServerConfig(false);
                  }}
                />
              </AnimatedCard>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
