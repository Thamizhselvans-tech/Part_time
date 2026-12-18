import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { TAMIL_NADU_DISTRICTS } from '../src/constants/locations';
import { AnimatedButton, AnimatedCard } from '../src/components/MotionCards';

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

  const districts = Object.keys(TAMIL_NADU_DISTRICTS);
  const taluks = TAMIL_NADU_DISTRICTS[district] || [];

  const handleRegister = async () => {
    setError('');
    setSubmitting(true);
    try {
      const u = await register({
        name,
        email,
        phone,
        password,
        role,
        ...(role === 'employer' && companyName ? { companyName } : {}),
        location: {
          country: 'India',
          state: 'Tamil Nadu',
          district,
          taluk,
          city: taluk,
          area: area || taluk,
          locality: area || taluk,
          pincode: pincode || '600042',
        },
      });
      router.replace(u.role === 'employer' ? '/(employer)' : '/(worker)');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Registration failed. Check all fields.';
      setError(msg);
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
            <TextInput placeholder="Password (Min 8 chars, A-z, 0-9)" placeholderTextColor={colors.textMuted} value={password} onChangeText={setPassword} secureTextEntry style={inputStyle} />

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
            <TextInput placeholder="Pincode (e.g. 600042)" placeholderTextColor={colors.textMuted} value={pincode} onChangeText={setPincode} keyboardType="number-pad" style={inputStyle} />

            <AnimatedButton title={submitting ? 'Creating...' : t.register} disabled={submitting} onPress={handleRegister} />
          </AnimatedCard>
          <View style={{ marginTop: 12 }}>
            <AnimatedButton title={`Already registered? ${t.login}`} variant="outline" onPress={() => router.replace('/login')} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
