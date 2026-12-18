import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { TAMIL_NADU_DISTRICTS } from '../../src/constants/locations';
import { AnimatedButton, AnimatedCard } from '../../src/components/MotionCards';

const JOB_CATEGORIES = [
  'Hospitality',
  'Retail',
  'Logistics & Delivery',
  'Skilled Trades',
  'Office & Admin',
  'Events & Catering',
];

export default function PostJobScreen() {
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const { user, colors, t } = useAuth();
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Hospitality');
  const [description, setDescription] = useState('');
  const [salaryMin, setSalaryMin] = useState('750');
  const [salaryType, setSalaryType] = useState<'daily' | 'monthly' | 'hourly'>('daily');
  const [requiredWorkers, setRequiredWorkers] = useState('2');
  const [jobDate, setJobDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [matchingMode, setMatchingMode] = useState<'area' | 'pincode' | 'taluk' | 'district'>('area');
  const [district, setDistrict] = useState(user?.location?.district || 'Chennai');
  const [taluk, setTaluk] = useState(user?.location?.taluk || 'Velachery');
  const [area, setArea] = useState(user?.location?.area || '');
  const [pincode, setPincode] = useState(user?.location?.pincode || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const districts = Object.keys(TAMIL_NADU_DISTRICTS);
  const taluks = TAMIL_NADU_DISTRICTS[district] || [district];

  useEffect(() => {
    if (!editId) return;
    api
      .get(`/jobs/${editId}`)
      .then((res) => {
        const j = res.data?.data?.job as Record<string, unknown> | undefined;
        if (!j) return;
        setTitle(String(j.title || ''));
        setCategory(String(j.category || 'Hospitality'));
        setDescription(String(j.description || ''));
        const sal = (j.salary as { min?: number }) || {};
        if (sal.min) setSalaryMin(String(sal.min));
        if (j.salaryType === 'monthly' || j.salaryType === 'hourly' || j.salaryType === 'daily') {
          setSalaryType(j.salaryType);
        }
        setRequiredWorkers(String(j.requiredWorkers || j.vacancies || 1));
        setJobDate(String(j.jobDate || ''));
        setStartTime(String(j.startTime || '09:00'));
        setEndTime(String(j.endTime || '17:00'));
        if (
          j.matchingMode === 'area' ||
          j.matchingMode === 'pincode' ||
          j.matchingMode === 'taluk' ||
          j.matchingMode === 'district'
        ) {
          setMatchingMode(j.matchingMode);
        }
        const loc = (j.location as Record<string, string>) || {};
        if (loc.district) setDistrict(loc.district);
        if (loc.taluk) setTaluk(loc.taluk);
        if (loc.area) setArea(loc.area);
        if (loc.pincode) setPincode(loc.pincode);
      })
      .catch(() => null);
  }, [editId]);

  const handlePublish = async () => {
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title,
        category,
        description,
        salary: { min: Number(salaryMin), currency: 'INR' },
        salaryType,
        jobType: 'part-time',
        vacancies: Number(requiredWorkers) || 1,
        requiredWorkers: Number(requiredWorkers) || 1,
        jobDate: jobDate || undefined,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        matchingMode,
        location: {
          country: 'India',
          state: user?.location?.state || 'Tamil Nadu',
          district,
          taluk,
          city: taluk,
          area: area || taluk,
          locality: area || taluk,
          pincode: pincode || '600042',
        },
        deadline: new Date(Date.now() + 14 * 86400_000).toISOString(),
        status: 'open',
      };

      if (editId) {
        await api.patch(`/jobs/${editId}`, payload);
      } else {
        await api.post('/jobs', payload);
      }
      router.replace('/(employer)/jobs');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Failed to save job';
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
            {editId ? 'Edit Job' : t.postJob}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 12 }}>{t.noGpsNote}</Text>

          <AnimatedCard>
            {error ? <Text style={{ color: colors.error, marginBottom: 10, fontWeight: '600' }}>{error}</Text> : null}

            <TextInput placeholder="Job Title (e.g. Evening Counter Staff)" placeholderTextColor={colors.textMuted} value={title} onChangeText={setTitle} style={inputStyle} />

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
              CATEGORY
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {JOB_CATEGORIES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setCategory(c)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 16,
                    marginRight: 8,
                    backgroundColor: category === c ? colors.primary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: category === c ? '#FFF' : colors.text }}>
                    {c}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput placeholder="Description & Work Details" placeholderTextColor={colors.textMuted} value={description} onChangeText={setDescription} multiline numberOfLines={3} style={inputStyle} />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <TextInput placeholder="Salary (INR)" placeholderTextColor={colors.textMuted} value={salaryMin} onChangeText={setSalaryMin} keyboardType="number-pad" style={inputStyle} />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput placeholder="Workers Needed" placeholderTextColor={colors.textMuted} value={requiredWorkers} onChangeText={setRequiredWorkers} keyboardType="number-pad" style={inputStyle} />
              </View>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
              SALARY TYPE
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {(['daily', 'hourly', 'monthly'] as const).map((st) => (
                <Pressable
                  key={st}
                  onPress={() => setSalaryType(st)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 10,
                    alignItems: 'center',
                    backgroundColor: salaryType === st ? colors.secondary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: salaryType === st ? '#FFF' : colors.text }}>
                    {st.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput placeholder="Job Date (e.g. 2026-12-20)" placeholderTextColor={colors.textMuted} value={jobDate} onChangeText={setJobDate} style={inputStyle} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <TextInput placeholder="Start (09:00)" placeholderTextColor={colors.textMuted} value={startTime} onChangeText={setStartTime} style={inputStyle} />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput placeholder="End (17:00)" placeholderTextColor={colors.textMuted} value={endTime} onChangeText={setEndTime} style={inputStyle} />
              </View>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
              TAMIL NADU LOCATION (MANUAL — NO GPS)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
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
                  <Text style={{ fontSize: 12, color: district === d ? '#FFF' : colors.text }}>{d}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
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
                  <Text style={{ fontSize: 12, color: taluk === tk ? '#FFF' : colors.text }}>{tk}</Text>
                </Pressable>
              ))}
            </ScrollView>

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

            <AnimatedButton
              title={submitting ? 'Saving...' : editId ? 'Update Job' : 'Publish Job'}
              disabled={submitting}
              onPress={handlePublish}
            />
          </AnimatedCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
