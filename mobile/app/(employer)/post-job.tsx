import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { AnimatedButton, AnimatedCard } from '../../src/components/MotionCards';

export default function PostJobScreen() {
  const { user, colors, t } = useAuth();
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Hospitality');
  const [description, setDescription] = useState('');
  const [salaryMin, setSalaryMin] = useState('750');
  const [salaryType, setSalaryType] = useState<'daily' | 'monthly' | 'hourly'>('daily');
  const [requiredWorkers, setRequiredWorkers] = useState('2');
  const [matchingMode, setMatchingMode] = useState<'area' | 'pincode' | 'taluk' | 'district'>('area');
  const [area, setArea] = useState(user?.location?.area || '');
  const [pincode, setPincode] = useState(user?.location?.pincode || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handlePublish = async () => {
    setError('');
    setSubmitting(true);
    try {
      await api.post('/jobs', {
        title,
        category,
        description,
        salary: { min: Number(salaryMin), currency: 'INR' },
        salaryType,
        jobType: 'part-time',
        vacancies: Number(requiredWorkers) || 1,
        requiredWorkers: Number(requiredWorkers) || 1,
        matchingMode,
        location: {
          country: 'India',
          state: user?.location?.state || 'Tamil Nadu',
          district: user?.location?.district || 'Chennai',
          taluk: user?.location?.taluk || 'Velachery',
          city: user?.location?.taluk || 'Velachery',
          area: area || user?.location?.area || 'Velachery',
          locality: area || user?.location?.area || 'Velachery',
          pincode: pincode || user?.location?.pincode || '600042',
        },
        deadline: new Date(Date.now() + 14 * 86400_000).toISOString(),
        status: 'open',
      });
      router.replace('/(employer)/jobs');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Failed to publish job';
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
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 4 }}>
            {t.postJob}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 12 }}>{t.noGpsNote}</Text>

          <AnimatedCard>
            {error ? <Text style={{ color: colors.error, marginBottom: 10, fontWeight: '600' }}>{error}</Text> : null}

            <TextInput placeholder="Job Title (e.g. Evening Counter Staff)" placeholderTextColor={colors.textMuted} value={title} onChangeText={setTitle} style={inputStyle} />
            <TextInput placeholder="Category (e.g. Hospitality, Retail)" placeholderTextColor={colors.textMuted} value={category} onChangeText={setCategory} style={inputStyle} />
            <TextInput placeholder="Description & Shift Timing" placeholderTextColor={colors.textMuted} value={description} onChangeText={setDescription} multiline numberOfLines={3} style={inputStyle} />
            <TextInput placeholder="Salary (INR)" placeholderTextColor={colors.textMuted} value={salaryMin} onChangeText={setSalaryMin} keyboardType="number-pad" style={inputStyle} />
            <TextInput placeholder="Required Workers" placeholderTextColor={colors.textMuted} value={requiredWorkers} onChangeText={setRequiredWorkers} keyboardType="number-pad" style={inputStyle} />
            <TextInput placeholder="Area" placeholderTextColor={colors.textMuted} value={area} onChangeText={setArea} style={inputStyle} />
            <TextInput placeholder="Pincode" placeholderTextColor={colors.textMuted} value={pincode} onChangeText={setPincode} keyboardType="number-pad" style={inputStyle} />

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 8 }}>
              MATCHING MODE
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {(['area', 'pincode', 'taluk', 'district'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setMatchingMode(m)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: matchingMode === m ? colors.primary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: matchingMode === m ? '#FFF' : colors.text }}>
                    {m.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            <AnimatedButton title={submitting ? 'Publishing...' : 'Publish Job'} disabled={submitting} onPress={handlePublish} />
          </AnimatedCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
