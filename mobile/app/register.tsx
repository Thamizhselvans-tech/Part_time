import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { extractApiError, getApiBaseUrl, setApiBaseUrl } from '../src/lib/api';
import { TAMIL_NADU_DISTRICTS } from '../src/constants/locations';
import { AnimatedButton, AnimatedCard } from '../src/components/MotionCards';

const normalizePhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (raw.trim().startsWith('+')) return `+${digits}`;
  return digits ? `+${digits}` : '';
};

export default function RegisterScreen() {
  const { role: initialRole } = useLocalSearchParams<{ role?: string }>();
  const { register, colors, t } = useAuth();
  const router = useRouter();

  const [role, setRole] = useState<'worker' | 'employer'>(
    initialRole === 'employer' ? 'employer' : 'worker'
  );
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91');
  const [password, setPassword] = useState('');
  const [district, setDistrict] = useState('Chennai');
  const [taluk, setTaluk] = useState('Velachery');
  const [area, setArea] = useState('');
  const [pincode, setPincode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());

  const districts = Object.keys(TAMIL_NADU_DISTRICTS);
  const taluks = TAMIL_NADU_DISTRICTS[district] || [];

  const handleRegister = async () => {
    setError('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const normalizedPhone = normalizePhone(phone);
    const trimmedPincode = (pincode.trim() || '600042').replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setError('Full Name must be at least 2 characters.');
      return;
    }
    if (role === 'employer' && companyName.trim().length < 2) {
      setError('Business / Shop Name must be at least 2 characters.');
      return;
    }
    if (!/^\+?[0-9]{10,15}$/.test(normalizedPhone)) {
      setError('Enter a valid 10-digit mobile number (e.g. 9876543210 or +919876543210).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError('Password must be 8+ characters with 1 uppercase, 1 lowercase, and 1 number (e.g. Work1234).');
      return;
    }
    if (!/^[0-9]{6}$/.test(trimmedPincode)) {
      setError('Pincode must be a 6-digit number (e.g. 600042).');
      return;
    }

    setSubmitting(true);
    try {
      const u = await register({
        name: trimmedName,
        email: trimmedEmail,
        phone: normalizedPhone,
        password,
        role,
        ...(role === 'employer' && companyName.trim() ? { companyName: companyName.trim() } : {}),
        location: {
          country: 'India',
          state: 'Tamil Nadu',
          district,
          taluk,
          city: taluk,
          area: area.trim() || taluk,
          locality: area.trim() || taluk,
          pincode: trimmedPincode,
        },
      });
      router.replace(u.role === 'employer' ? '/(employer)' : '/(worker)');
    } catch (err: unknown) {
      setError(extractApiError(err, 'Registration failed. Check all fields.'));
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
    marginBottom: 12,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <Text style={{ fontSize: 26, fontWeight: '800', color: colors.secondary }}>
            {role === 'employer' ? 'Employer Registration' : 'Worker Registration'}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4, marginBottom: 16 }}>
            {t.noGpsNote}
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
            {(['worker', 'employer'] as const).map((r) => (
              <Pressable
                key={r}
                onPress={() => setRole(r)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: role === r ? colors.primary : colors.border,
                  backgroundColor: role === r ? `${colors.primary}15` : colors.surface,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontWeight: '700', color: role === r ? colors.primary : colors.textMuted }}>
                  {r === 'worker' ? 'Worker' : 'Employer'}
                </Text>
              </Pressable>
            ))}
          </View>

          <AnimatedCard>
            {error ? <Text style={{ color: colors.error, marginBottom: 10, fontWeight: '600' }}>{error}</Text> : null}

            <TextInput placeholder="Full Name" placeholderTextColor={colors.textMuted} value={name} onChangeText={setName} style={inputStyle} />
            {role === 'employer' && (
              <TextInput placeholder="Business / Shop Name" placeholderTextColor={colors.textMuted} value={companyName} onChangeText={setCompanyName} style={inputStyle} />
            )}
            <TextInput placeholder="Phone (+919876543210)" placeholderTextColor={colors.textMuted} value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={inputStyle} />
            <TextInput placeholder="Email" placeholderTextColor={colors.textMuted} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={inputStyle} />
            <TextInput placeholder="Password (e.g. Work1234)" placeholderTextColor={colors.textMuted} value={password} onChangeText={setPassword} secureTextEntry style={inputStyle} />

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 8 }}>
              TAMIL NADU LOCATION (MANUAL — NO GPS)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {districts.map((d) => (
                <Pressable
                  key={d}
                  onPress={() => {
                    setDistrict(d);
                    setTaluk(TAMIL_NADU_DISTRICTS[d][0] || d);
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    marginRight: 8,
                    backgroundColor: district === d ? colors.primary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: district === d ? '#FFF' : colors.text }}>
                    {d}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {taluks.map((tk) => (
                <Pressable
                  key={tk}
                  onPress={() => setTaluk(tk)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    marginRight: 8,
                    backgroundColor: taluk === tk ? colors.secondary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: taluk === tk ? '#FFF' : colors.text }}>
                    {tk}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput placeholder="Area / Locality" placeholderTextColor={colors.textMuted} value={area} onChangeText={setArea} style={inputStyle} />
            <TextInput placeholder="Pincode (e.g. 600042)" placeholderTextColor={colors.textMuted} value={pincode} onChangeText={setPincode} keyboardType="number-pad" maxLength={6} style={inputStyle} />

            <AnimatedButton title={submitting ? 'Creating...' : t.register} disabled={submitting} onPress={handleRegister} />
          </AnimatedCard>

          <View style={{ marginTop: 12, gap: 10 }}>
            <AnimatedButton title={`Already registered? ${t.login}`} variant="outline" onPress={() => router.replace('/login')} />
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
