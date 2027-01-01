import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/context/AuthContext';
import { TAMIL_NADU_DISTRICTS } from '../../src/constants/locations';
import { AnimatedButton, AnimatedCard } from '../../src/components/MotionCards';
import { ClickableNotificationContent } from '../../src/components/ClickableNotificationContent';

type EmpTab = 'overview' | 'edit' | 'payments' | 'notifications';

export default function EmployerProfileScreen() {
  const { user, colors, t, lang, setLang, logout, refreshSession } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<EmpTab>('overview');
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([]);
  const [notifications, setNotifications] = useState<Array<Record<string, unknown>>>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState(user?.name || '');
  const [businessType, setBusinessType] = useState('small-business');
  const [whatsappNumber, setWhatsappNumber] = useState(user?.phone || '');
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [businessAddress, setBusinessAddress] = useState('');
  const [description, setDescription] = useState('');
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
      const [profRes, txRes, notifRes] = await Promise.all([
        api.get('/profiles/employer/me').catch(() => null),
        api.get('/transactions', { params: { limit: 50 } }).catch(() => null),
        api.get('/notifications', { params: { limit: 30 } }).catch(() => null),
      ]);
      const p = profRes?.data?.data?.profile as Record<string, unknown> | undefined;
      if (p) {
        setBusinessName(String(p.businessName || p.companyName || ''));
        setOwnerName(String(p.ownerName || user?.name || ''));
        setBusinessType(String(p.businessType || p.employerType || 'small-business'));
        setWhatsappNumber(String(p.whatsappNumber || p.businessPhone || user?.phone || ''));
        setWhatsappConsent(p.whatsappConsent !== false);
        setBusinessAddress(String(p.businessAddress || ''));
        setDescription(String(p.description || ''));
        const loc = (p.location as Record<string, string>) || {};
        if (loc.district) setDistrict(loc.district);
        if (loc.taluk) setTaluk(loc.taluk);
        if (loc.area) setArea(loc.area);
        if (loc.pincode) setPincode(loc.pincode);
      }
      setTransactions(txRes?.data?.data?.items || []);
      setNotifications(notifRes?.data?.data?.items || []);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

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
      const cleanOwner = ownerName.trim() || user?.name || '';
      const cleanWa = whatsappNumber.trim();
      await Promise.all([
        api.patch('/profiles/me', {
          ...(cleanOwner.length >= 2 ? { name: cleanOwner } : {}),
          location,
        }),
        api.put('/profiles/employer/me', {
          businessName: businessName.trim() || cleanOwner || 'Business',
          companyName: businessName.trim() || cleanOwner || 'Business',
          ownerName: cleanOwner,
          businessType,
          ...(cleanWa ? { whatsappNumber: cleanWa } : {}),
          whatsappConsent,
          businessAddress: businessAddress.trim(),
          description: description.trim(),
          location,
        }),
      ]);
      await refreshSession();
      setStatusMsg('Business profile updated!');
      setTab('overview');
    } catch (err: unknown) {
      const errObj = (err as {
        response?: { data?: { error?: { message?: string; details?: Array<{ path?: string; message?: string }> } } };
      })?.response?.data?.error;
      const firstDetail = errObj?.details?.[0];
      const msg = firstDetail?.message
        ? `${firstDetail.path ? `${firstDetail.path}: ` : ''}${firstDetail.message}`
        : errObj?.message || 'Failed to update business profile';
      setStatusMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  const markPaid = async (txId: string) => {
    await api.patch(`/transactions/${txId}`, { paymentStatus: 'paid' }).catch(() => null);
    load();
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
          Business {t.profile}
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {(
            [
              { key: 'overview', label: 'Overview' },
              { key: 'edit', label: t.editProfile },
              { key: 'payments', label: 'Payments' },
              { key: 'notifications', label: t.notifications },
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
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                {businessName || user?.name}
              </Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4 }}>
                {user?.email} · {user?.phone}
              </Text>
              <Text style={{ fontSize: 13, color: colors.primary, marginTop: 6, fontWeight: '600' }}>
                {user?.location?.area}, {user?.location?.taluk}, {user?.location?.district} – {user?.location?.pincode}
              </Text>
            </AnimatedCard>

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
              Edit Business Profile
            </Text>
            <TextInput placeholder="Business / Shop Name" placeholderTextColor={colors.textMuted} value={businessName} onChangeText={setBusinessName} style={inputStyle} />
            <TextInput placeholder="Owner Name" placeholderTextColor={colors.textMuted} value={ownerName} onChangeText={setOwnerName} style={inputStyle} />
            <TextInput placeholder="Business Type (e.g. Restaurant, Retail Shop)" placeholderTextColor={colors.textMuted} value={businessType} onChangeText={setBusinessType} style={inputStyle} />
            <TextInput placeholder="WhatsApp Number (+91...)" placeholderTextColor={colors.textMuted} value={whatsappNumber} onChangeText={setWhatsappNumber} keyboardType="phone-pad" style={inputStyle} />
            <TextInput placeholder="Business Address" placeholderTextColor={colors.textMuted} value={businessAddress} onChangeText={setBusinessAddress} style={inputStyle} />
            <TextInput placeholder="Business Description" placeholderTextColor={colors.textMuted} value={description} onChangeText={setDescription} multiline numberOfLines={3} style={inputStyle} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>Allow Worker WhatsApp Contact</Text>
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

        {tab === 'payments' && (
          <AnimatedCard>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.secondary, marginBottom: 8 }}>
              Payment Tracking
            </Text>
            {transactions.length === 0 ? (
              <Text style={{ color: colors.textMuted }}>No worker payment records yet.</Text>
            ) : (
              transactions.map((tx) => (
                <View key={String(tx.id)} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                      <Text style={{ fontWeight: '700', color: colors.text }}>₹{Number(tx.amount || 0)}</Text>
                      <Text style={{ fontSize: 12, color: tx.paymentStatus === 'paid' ? colors.success : colors.warning, fontWeight: '700' }}>
                        {String(tx.paymentStatus || 'pending').toUpperCase()}
                      </Text>
                    </View>
                    {tx.paymentStatus !== 'paid' && (
                      <AnimatedButton title="Mark Paid" onPress={() => markPaid(String(tx.id))} />
                    )}
                  </View>
                </View>
              ))
            )}
          </AnimatedCard>
        )}

        {tab === 'notifications' && (
          <AnimatedCard>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.secondary, marginBottom: 8 }}>
              {t.notifications}
            </Text>
            {notifications.length === 0 ? (
              <Text style={{ color: colors.textMuted }}>No notifications yet.</Text>
            ) : (
              notifications.map((n) => (
                <View key={String(n.id)} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Text style={{ fontWeight: '700', color: colors.text }}>{String(n.title || 'Update')}</Text>
                  <ClickableNotificationContent
                    message={String(n.message || '')}
                    link={typeof n.link === 'string' ? n.link : undefined}
                    fontSize={12}
                  />
                </View>
              ))
            )}
          </AnimatedCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
