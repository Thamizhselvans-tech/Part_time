import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/context/AuthContext';
import { AnimatedButton, AnimatedCard } from '../src/components/MotionCards';

export default function OnboardingScreen() {
  const { colors, t, lang, setLang } = useAuth();
  const router = useRouter();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: 24, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image
            source={require('../assets/icon.png')}
            style={{ width: 38, height: 38, borderRadius: 10 }}
          />
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.secondary }}>{t.brand}</Text>
        </View>
        <Pressable
          onPress={() => setLang(lang === 'en' ? 'ta' : 'en')}
          style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
            {lang === 'en' ? 'தமிழ்' : 'English'}
          </Text>
        </Pressable>
      </View>

      <View>
        <AnimatedCard delay={50}>
          <Ionicons name="shield-checkmark" size={32} color={colors.primary} />
          <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, marginTop: 12 }}>
            {t.tagline}
          </Text>
          <Text style={{ fontSize: 14, color: colors.textMuted, marginTop: 8, lineHeight: 20 }}>
            {t.noGpsNote}. Connect with verified local employers or hire trusted part-time workers in minutes.
          </Text>
        </AnimatedCard>

        <AnimatedCard delay={150}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Choose Your Role</Text>
          <View style={{ marginTop: 12, gap: 10 }}>
            <AnimatedButton
              title="I am a Worker (Find Jobs)"
              onPress={() => router.push('/register?role=worker')}
            />
            <AnimatedButton
              title="I am an Employer (Hire Workers)"
              variant="secondary"
              onPress={() => router.push('/register?role=employer')}
            />
          </View>
        </AnimatedCard>
      </View>

      <AnimatedButton
        title="Already have an account? Log In"
        variant="outline"
        onPress={() => router.push('/login')}
      />
    </SafeAreaView>
  );
}
