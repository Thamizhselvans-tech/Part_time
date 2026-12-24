import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, extractApiError } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { TAMIL_NADU_DISTRICTS } from '../../src/constants/locations';
import { AnimatedButton, AnimatedCard } from '../../src/components/MotionCards';
import { ConnectingOverlay, ConnectionAnimState } from '../../src/components/ConnectingOverlay';
import { JobImageItem, JobPhotosPicker } from '../../src/components/JobPhotosPicker';

const FALLBACK_CATEGORIES = [
  'Catering',
  'Hotels',
  'Restaurants',
  'Marriage Functions',
  'Event Management',
  'Supermarkets',
  'Warehouse & Packing',
  'Delivery & Logistics',
  'Retail & Shops',
  'Office & Computer Jobs',
];
const EMPLOYMENT_TYPES: Array<{ key: 'daily' | 'part-time' | 'temporary' | 'event-based' | 'project-based'; label: string }> = [
  { key: 'daily', label: 'Daily' },
  { key: 'part-time', label: 'Part-Time' },
  { key: 'temporary', label: 'Temporary' },
  { key: 'event-based', label: 'Event' },
  { key: 'project-based', label: 'Project' },
];

export default function PostJobScreen() {
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const { user, colors, t } = useAuth();
  const router = useRouter();

  const [dynamicCategories, setDynamicCategories] = useState<Array<{ name: string; subcategories?: string[] }>>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Catering');
  const [subcategory, setSubcategory] = useState('');
  const [employmentType, setEmploymentType] = useState<'daily' | 'part-time' | 'temporary' | 'event-based' | 'project-based'>('part-time');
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
  const [connState, setConnState] = useState<ConnectionAnimState>('idle');
  const [imageItems, setImageItems] = useState<JobImageItem[]>([]);

  const districts = Object.keys(TAMIL_NADU_DISTRICTS);
  const taluks = TAMIL_NADU_DISTRICTS[district] || [district];
  const categoryNames = dynamicCategories.length > 0 ? dynamicCategories.map((c) => c.name) : FALLBACK_CATEGORIES;
  const activeCatObj = dynamicCategories.find((c) => c.name === category);
  const subcategories = activeCatObj?.subcategories || [];

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => {
        const list = (res.data?.data?.categories || []) as Array<{ name: string; subcategories?: string[]; isActive?: boolean }>;
        const activeList = list.filter((c) => c.isActive !== false && c.name);
        if (activeList.length > 0) {
          setDynamicCategories(activeList);
          if (!editId) setCategory(activeList[0].name);
        }
      })
      .catch(() => null);
  }, [editId]);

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
        const existingItems = Array.isArray(j.imageItems) ? (j.imageItems as JobImageItem[]) : [];
        const existingUrls = Array.isArray(j.images) ? (j.images as string[]) : [];
        if (existingItems.length > 0) {
          setImageItems(existingItems.map((it) => ({ ...it, status: 'uploaded' })));
        } else if (existingUrls.length > 0) {
          setImageItems(existingUrls.map((u, idx) => ({ url: u, isCover: idx === 0, status: 'uploaded' })));
        }
      })
      .catch(() => null);
  }, [editId]);

  const handlePublish = async () => {
    if (title.trim().length < 3) {
      setError('Please enter a job title (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please enter a job description (at least 10 characters).');
      return;
    }
    if (!Number(salaryMin) || Number(salaryMin) <= 0) {
      setError('Please enter a valid salary amount.');
      return;
    }
    if (imageItems.some((it) => it.status === 'uploading')) {
      setError('Please wait for image uploads to finish before publishing.');
      return;
    }
    setError('');
    setSubmitting(true);
    setConnState('connecting');
    try {
      const uploadedItems = imageItems.filter((it) => it.status !== 'error' && it.url);
      const coverFirst = [
        ...uploadedItems.filter((it) => it.isCover),
        ...uploadedItems.filter((it) => !it.isCover),
      ];
      const payload = {
        title: title.trim(),
        category,
        subcategory: subcategory || undefined,
        description: description.trim(),
        salary: { min: Number(salaryMin), currency: 'INR' },
        salaryType,
        jobType: 'part-time',
        employmentType,
        vacancies: Number(requiredWorkers) || 1,
        requiredWorkers: Number(requiredWorkers) || 1,
        jobDate: jobDate || undefined,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        matchingMode,
        images: coverFirst.map((it) => it.url),
        imageItems: coverFirst.map((it) => ({
          url: it.url,
          key: it.key,
          isCover: Boolean(it.isCover),
          description: it.description || '',
          width: it.width,
          height: it.height,
          mimeType: it.mimeType,
          sizeBytes: it.sizeBytes,
        })),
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

      setConnState('synchronizing');
      if (editId) {
        await api.patch(`/jobs/${editId}`, payload);
      } else {
        await api.post('/jobs', payload);
      }
      setConnState('success');
      setTimeout(() => {
        setConnState('idle');
        router.replace('/(employer)/jobs');
      }, 950);
    } catch (err: unknown) {
      setError(extractApiError(err, 'Could not publish job'));
      setConnState('failure');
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
              {categoryNames.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => {
                    setCategory(c);
                    setSubcategory('');
                  }}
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

            {subcategories.length > 0 && (
              <>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
                  SUBCATEGORY
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                  {subcategories.map((sub) => (
                    <Pressable
                      key={sub}
                      onPress={() => setSubcategory(subcategory === sub ? '' : sub)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 14,
                        marginRight: 8,
                        backgroundColor: subcategory === sub ? '#142B5E' : colors.background,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '600', color: subcategory === sub ? '#FFF' : colors.text }}>
                        {sub}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 }}>
              EMPLOYMENT TYPE
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {EMPLOYMENT_TYPES.map((et) => (
                <Pressable
                  key={et.key}
                  onPress={() => setEmploymentType(et.key)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 16,
                    marginRight: 8,
                    backgroundColor: employmentType === et.key ? colors.primary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: employmentType === et.key ? '#FFF' : colors.text }}>
                    {et.label}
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

            <JobPhotosPicker
              items={imageItems}
              onChange={setImageItems}
              maxImages={5}
              jobId={editId}
            />

            <AnimatedButton
              title={submitting ? 'Saving...' : editId ? 'Update Job' : 'Publish Job'}
              disabled={submitting}
              onPress={handlePublish}
            />
          </AnimatedCard>
        </ScrollView>
      </KeyboardAvoidingView>
      <ConnectingOverlay
        visible={connState !== 'idle'}
        state={connState}
        title={connState === 'failure' ? 'Could Not Publish Job' : undefined}
        errorMessage={error}
        onBack={() => setConnState('idle')}
        onRetry={handlePublish}
      />
    </SafeAreaView>
  );
}
