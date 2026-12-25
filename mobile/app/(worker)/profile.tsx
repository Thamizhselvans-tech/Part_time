import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { TAMIL_NADU_DISTRICTS } from '../../src/constants/locations';
import { AnimatedButton, AnimatedCard } from '../../src/components/MotionCards';

type ProfileTab = 'overview' | 'edit' | 'earnings' | 'attendance' | 'reviews';

export default function WorkerProfileScreen() {
  const { user, colors, t, lang, setLang, logout, refreshSession } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<ProfileTab>('overview');
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([]);
  const [attendance, setAttendance] = useState<Array<Record<string, unknown>>>([]);
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // Edit profile form state
  const [fullName, setFullName] = useState(user?.name || '');
  const [skillsText, setSkillsText] = useState('');
  const [categoriesText, setCategoriesText] = useState('');
  const [experience, setExperience] = useState('');
  const [preferredSalary, setPreferredSalary] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [district, setDistrict] = useState(user?.location?.district || 'Chennai');
  const [taluk, setTaluk] = useState(user?.location?.taluk || 'Velachery');
  const [area, setArea] = useState(user?.location?.area || '');
  const [pincode, setPincode] = useState(user?.location?.pincode || '');
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const districts = Object.keys(TAMIL_NADU_DISTRICTS);
  const taluks = TAMIL_NADU_DISTRICTS[district] || [district];

  const load = async () => {
    try {
      const [profRes, txRes, attRes, revRes] = await Promise.all([
        api.get('/profiles/worker/me').catch(() => null),
        api.get('/transactions', { params: { limit: 50 } }).catch(() => null),
        api.get('/attendance', { params: { limit: 50 } }).catch(() => null),
        api.get('/reviews', { params: { limit: 30 } }).catch(() => null),
      ]);
      const p = profRes?.data?.data?.profile as Record<string, unknown> | undefined;
      if (p) {
        setSkillsText(Array.isArray(p.skills) ? p.skills.join(', ') : '');
        setCategoriesText(Array.isArray(p.jobCategories) ? p.jobCategories.join(', ') : '');
        const expVal = p.experience;
        if (Array.isArray(expVal)) {
          setExperience(
            expVal
              .map((item) => {
                if (typeof item === 'string') return item;
                if (item && typeof item === 'object') {
                  const rec = item as Record<string, unknown>;
                  return String(rec.duration || rec.title || '').trim();
                }
                return '';
              })
              .filter(Boolean)
              .join(', ')
          );
        } else {
          setExperience(String(expVal || ''));
        }
        const expSal = p.expectedSalary as Record<string, unknown> | undefined;
        const salAmt = expSal?.amount ?? p.preferredSalary;
        setPreferredSalary(salAmt ? String(salAmt) : '');
        setIsAvailable(p.isAvailable !== false);
        setWhatsappConsent(p.whatsappConsent !== false);
        const loc = (p.location as Record<string, string>) || {};
        if (loc.district) setDistrict(loc.district);
        if (loc.taluk) setTaluk(loc.taluk);
        if (loc.area) setArea(loc.area);
        if (loc.pincode) setPincode(loc.pincode);
      }
      setTransactions(txRes?.data?.data?.items || []);
      setAttendance(attRes?.data?.data?.items || []);
      setReviews(revRes?.data?.data?.items || []);
      setAvgRating(Number(revRes?.data?.data?.avgRating || 0));
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const paidEarnings = transactions
    .filter((x) => x.paymentStatus === 'paid')
    .reduce((s, x) => s + Number(x.amount || 0), 0);
  const pendingEarnings = transactions
    .filter((x) => x.paymentStatus === 'pending')
    .reduce((s, x) => s + Number(x.amount || 0), 0);

  const saveProfile = async () => {
    setStatusMsg('');
    setSaving(true);
    try {
      const location = {
        country: 'India',
        state: 'Tamil Nadu',
        district,
        taluk,
        city: taluk,
        area: area.trim() || taluk,
        locality: area.trim() || taluk,
        pincode: pincode.trim() || '600042',
      };
      const cleanExp = experience.trim();
      const parsedSalary = Number(preferredSalary);
      const cleanName = fullName.trim() || user?.name || '';
      await Promise.all([
        api.patch('/profiles/me', {
          ...(cleanName.length >= 2 ? { name: cleanName } : {}),
          location,
        }),
        api.put('/profiles/worker/me', {
          skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
          jobCategories: categoriesText.split(',').map((s) => s.trim()).filter(Boolean),
          experience: cleanExp
            ? [{ title: cleanExp.slice(0, 120), company: 'WorkConnect', duration: cleanExp.slice(0, 80) }]
            : [],
          ...(Number.isFinite(parsedSalary) && parsedSalary > 0
            ? { expectedSalary: { amount: parsedSalary, salaryType: 'daily', currency: 'INR' } }
            : {}),
          isAvailable,
          whatsappConsent,
        }),
      ]);
      await refreshSession();
      setStatusMsg('Profile updated successfully!');
      setTab('overview');
    } catch (err: unknown) {
      const errObj = (err as {
        response?: { data?: { error?: { message?: string; details?: Array<{ path?: string; message?: string }> } } };
      })?.response?.data?.error;
      const firstDetail = errObj?.details?.[0];
      const msg = firstDetail?.message
        ? `${firstDetail.path ? `${firstDetail.path}: ` : ''}${firstDetail.message}`
        : errObj?.message || 'Failed to update profile';
      setStatusMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 10,
    color: colors.text,
    marginBottom: 10,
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
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary, marginBottom: 12 }}>
          {t.profile}
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {(
            [
              { key: 'overview', label: 'Overview' },
              { key: 'edit', label: t.editProfile },
              { key: 'earnings', label: t.earnings },
              { key: 'attendance', label: t.attendance },
              { key: 'reviews', label: t.reviews },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 16,
                marginRight: 8,
                backgroundColor: tab === item.key ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: tab === item.key ? '#FFF' : colors.text }}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {statusMsg ? (
          <AnimatedCard>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{statusMsg}</Text>
          </AnimatedCard>
        ) : null}

        {tab === 'overview' && (
          <>
            <AnimatedCard>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{user?.name}</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4 }}>
                {user?.email} · {user?.phone}
              </Text>
              <Text style={{ fontSize: 13, color: colors.primary, marginTop: 6, fontWeight: '600' }}>
                {user?.location?.area}, {user?.location?.taluk}, {user?.location?.district} – {user?.location?.pincode}
              </Text>
              {skillsText ? (
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 6 }}>
                  Skills: {skillsText}
                </Text>
              ) : null}
            </AnimatedCard>

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <AnimatedCard style={{ flex: 1, marginBottom: 0 }}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: colors.success }}>₹{paidEarnings}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{t.earnings}</Text>
              </AnimatedCard>
              <AnimatedCard style={{ flex: 1, marginBottom: 0 }}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: colors.primary }}>{attendance.length}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{t.attendance}</Text>
              </AnimatedCard>
            </View>

            <AnimatedCard>
              <AnimatedButton
                title={`${t.languageLabel}: ${lang === 'en' ? 'English (Switch to தமிழ்)' : 'தமிழ் (Switch to English)'}`}
                variant="outline"
                onPress={() => setLang(lang === 'en' ? 'ta' : 'en')}
              />
              <View style={{ height: 10 }} />
              <AnimatedButton
                title={t.logout}
                variant="secondary"
                onPress={async () => {
                  await logout();
                  router.replace('/onboarding');
                }}
              />
            </AnimatedCard>
          </>
        )}

        {tab === 'edit' && (
          <AnimatedCard>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.secondary, marginBottom: 10 }}>
              {t.editProfile}
            </Text>
            <TextInput placeholder="Full Name" placeholderTextColor={colors.textMuted} value={fullName} onChangeText={setFullName} style={inputStyle} />
            <TextInput placeholder="Skills (comma separated, e.g. Cashier, Cooking)" placeholderTextColor={colors.textMuted} value={skillsText} onChangeText={setSkillsText} style={inputStyle} />
            <TextInput placeholder="Preferred Categories (e.g. Hospitality, Retail)" placeholderTextColor={colors.textMuted} value={categoriesText} onChangeText={setCategoriesText} style={inputStyle} />
            <TextInput placeholder="Experience (e.g. 2 years)" placeholderTextColor={colors.textMuted} value={experience} onChangeText={setExperience} style={inputStyle} />
            <TextInput placeholder="Preferred Daily Salary (INR)" placeholderTextColor={colors.textMuted} value={preferredSalary} onChangeText={setPreferredSalary} keyboardType="number-pad" style={inputStyle} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>{t.availableForWork}</Text>
              <Switch value={isAvailable} onValueChange={setIsAvailable} trackColor={{ true: colors.primary }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>Allow Employer WhatsApp Contact</Text>
              <Switch value={whatsappConsent} onValueChange={setWhatsappConsent} trackColor={{ true: colors.primary }} />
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

            <TextInput placeholder="Area / Locality" placeholderTextColor={colors.textMuted} value={area} onChangeText={setArea} style={inputStyle} />
            <TextInput placeholder="Pincode" placeholderTextColor={colors.textMuted} value={pincode} onChangeText={setPincode} keyboardType="number-pad" style={inputStyle} />

            <AnimatedButton title={saving ? 'Saving...' : t.saveChanges} disabled={saving} onPress={saveProfile} />
          </AnimatedCard>
        )}

        {tab === 'earnings' && (
          <AnimatedCard>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.secondary, marginBottom: 8 }}>
              {t.earnings}
            </Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.success, marginBottom: 4 }}>
              Paid: ₹{paidEarnings} · Pending: ₹{pendingEarnings}
            </Text>
            {transactions.length === 0 ? (
              <Text style={{ color: colors.textMuted, marginTop: 6 }}>No payment records yet.</Text>
            ) : (
              transactions.map((tx) => (
                <View key={String(tx.id)} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '700', color: colors.text }}>₹{Number(tx.amount || 0)}</Text>
                    <Text style={{ fontWeight: '700', color: tx.paymentStatus === 'paid' ? colors.success : colors.warning }}>
                      {String(tx.paymentStatus || 'pending').toUpperCase()}
                    </Text>
                  </View>
                  {tx.notes ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{String(tx.notes)}</Text> : null}
                </View>
              ))
            )}
          </AnimatedCard>
        )}

        {tab === 'attendance' && (
          <AnimatedCard>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.secondary, marginBottom: 8 }}>
              {t.attendance}
            </Text>
            {attendance.length === 0 ? (
              <Text style={{ color: colors.textMuted }}>No attendance records yet.</Text>
            ) : (
              attendance.map((att) => (
                <View key={String(att.id)} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '700', color: colors.text }}>Job #{String(att.jobId).slice(0, 8)}</Text>
                    <Text style={{ fontWeight: '700', color: att.status === 'present' ? colors.success : colors.warning }}>
                      {String(att.status || '').toUpperCase()}
                    </Text>
                  </View>
                  {att.notes ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{String(att.notes)}</Text> : null}
                </View>
              ))
            )}
          </AnimatedCard>
        )}

        {tab === 'reviews' && (
          <AnimatedCard>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.secondary, marginBottom: 8 }}>
              {t.reviews} {avgRating > 0 ? `(${avgRating} ★)` : ''}
            </Text>
            {reviews.length === 0 ? (
              <Text style={{ color: colors.textMuted }}>No reviews received yet.</Text>
            ) : (
              reviews.map((r) => (
                <View key={String(r.id)} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Text style={{ fontWeight: '700', color: colors.warning }}>{'★'.repeat(Number(r.rating || 5))}</Text>
                  <Text style={{ color: colors.text, marginTop: 2 }}>{String(r.comment || '')}</Text>
                </View>
              ))
            )}
          </AnimatedCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
