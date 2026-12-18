import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { TAMIL_NADU_DISTRICTS } from '../../src/constants/locations';
import { AnimatedButton, AnimatedCard, SkeletonCard } from '../../src/components/MotionCards';

const CATEGORIES = ['All', 'Hospitality', 'Retail', 'Logistics & Delivery', 'Skilled Trades', 'Office & Admin', 'Events & Catering'];

export default function WorkerJobsScreen() {
  const { colors, t } = useAuth();
  const router = useRouter();
  const [keyword, setKeyword] = useState('');
  const [area, setArea] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const districts = ['All', ...Object.keys(TAMIL_NADU_DISTRICTS)];

  const load = async () => {
    setError('');
    try {
      const [jobsRes, savedRes] = await Promise.all([
        showSavedOnly
          ? api.get('/jobs/saved/me', { params: { limit: 50 } })
          : api.get('/jobs', {
              params: {
                keyword: keyword.trim() || undefined,
                area: area.trim() || undefined,
                category: selectedCategory !== 'All' ? selectedCategory : undefined,
                district: selectedDistrict !== 'All' ? selectedDistrict : undefined,
                limit: 30,
              },
            }),
        api.get('/jobs/saved/me', { params: { limit: 50 } }).catch(() => null),
      ]);

      const rawItems = (jobsRes.data?.data?.items || []) as Array<Record<string, unknown>>;
      const normalized = showSavedOnly
        ? rawItems.map((entry) => (entry.jobId as Record<string, unknown>) || entry).filter(Boolean)
        : rawItems;
      setJobs(normalized);

      const savedList = (savedRes?.data?.data?.items || []) as Array<Record<string, unknown>>;
      const ids = new Set<string>();
      savedList.forEach((s) => {
        const j = s.jobId as { id?: string } | string;
        if (typeof j === 'object' && j?.id) ids.add(String(j.id));
        else if (typeof j === 'string') ids.add(j);
        else if (s.id) ids.add(String(s.id));
      });
      setSavedIds(ids);
    } catch {
      setError('Could not load jobs. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedCategory, selectedDistrict, showSavedOnly]);

  const toggleSave = async (jobId: string) => {
    const isSaved = savedIds.has(jobId);
    try {
      if (isSaved) {
        await api.delete(`/jobs/${jobId}/save`);
        const next = new Set(savedIds);
        next.delete(jobId);
        setSavedIds(next);
      } else {
        await api.post(`/jobs/${jobId}/save`);
        const next = new Set(savedIds);
        next.add(jobId);
        setSavedIds(next);
      }
    } catch {
      // ignore transient error
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary }}>
            {showSavedOnly ? t.savedJobs : t.findJobs}
          </Text>
          <Pressable
            onPress={() => setShowSavedOnly(!showSavedOnly)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 16,
              backgroundColor: showSavedOnly ? colors.primary : colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Ionicons name={showSavedOnly ? 'bookmark' : 'bookmark-outline'} size={15} color={showSavedOnly ? '#FFF' : colors.primary} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: showSavedOnly ? '#FFF' : colors.primary }}>
              {t.savedJobs}
            </Text>
          </Pressable>
        </View>

        {!showSavedOnly && (
          <AnimatedCard>
            <TextInput
              placeholder="Keyword (e.g. Waiter, Electrician)"
              placeholderTextColor={colors.textMuted}
              value={keyword}
              onChangeText={setKeyword}
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 10 }}
            />
            <TextInput
              placeholder="Area or Pincode (Manual — No GPS)"
              placeholderTextColor={colors.textMuted}
              value={area}
              onChangeText={setArea}
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 10 }}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setSelectedCategory(cat)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    marginRight: 8,
                    backgroundColor: selectedCategory === cat ? colors.primary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: selectedCategory === cat ? '#FFF' : colors.text }}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {districts.map((dist) => (
                <Pressable
                  key={dist}
                  onPress={() => setSelectedDistrict(dist)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    marginRight: 8,
                    backgroundColor: selectedDistrict === dist ? colors.secondary : colors.background,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: selectedDistrict === dist ? '#FFF' : colors.text }}>
                    {dist}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <AnimatedButton title={t.searchJobs} onPress={load} />
          </AnimatedCard>
        )}

        {error ? (
          <AnimatedCard>
            <Text style={{ color: colors.error, fontWeight: '600' }}>{error}</Text>
          </AnimatedCard>
        ) : null}

        {loading ? (
          <SkeletonCard />
        ) : jobs.length === 0 ? (
          <AnimatedCard>
            <Text style={{ color: colors.textMuted }}>
              {showSavedOnly ? 'No saved jobs yet.' : 'No jobs found for those filters.'}
            </Text>
          </AnimatedCard>
        ) : (
          jobs.map((j) => {
            const jId = String(j.id);
            const loc = (j.location as Record<string, string>) || {};
            const sal = (j.salary as { min?: number }) || {};
            const reqWorkers = Number(j.requiredWorkers || j.vacancies || 1);
            const accWorkers = Number(j.acceptedWorkers || 0);
            const slotsLeft = Math.max(0, reqWorkers - accWorkers);
            const isSaved = savedIds.has(jId);
            return (
              <AnimatedCard key={jId}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                      {String(j.category || 'General')} · {String(j.matchingMode || 'area').toUpperCase()} MATCH
                    </Text>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 2 }}>
                      {String(j.title)}
                    </Text>
                  </View>
                  <Pressable onPress={() => toggleSave(jId)} accessibilityLabel="Save job">
                    <Ionicons
                      name={isSaved ? 'bookmark' : 'bookmark-outline'}
                      size={22}
                      color={isSaved ? colors.primary : colors.textMuted}
                    />
                  </Pressable>
                </View>

                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
                  {loc.area}, {loc.taluk}, {loc.district} – {loc.pincode}
                </Text>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 12 }}>
                  <Text style={{ fontWeight: '800', fontSize: 15, color: colors.primary }}>
                    ₹{sal.min || 0} / {String(j.salaryType || 'daily')}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: slotsLeft > 0 ? colors.success : colors.error }}>
                    {slotsLeft} / {reqWorkers} {t.slotsLeft}
                  </Text>
                </View>

                <AnimatedButton title="View & Apply" variant="outline" onPress={() => router.push(`/job/${jId}`)} />
              </AnimatedCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
