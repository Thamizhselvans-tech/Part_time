import React from 'react';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { TabIcon } from '../../src/components/TabIcon';

export default function EmployerTabsLayout() {
  const { colors, t } = useAuth();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIconStyle: {
          marginBottom: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 60 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.home,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="home" size={22} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: t.myJobs,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="briefcase" size={22} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="post-job"
        options={{
          title: t.postJob,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="add-circle" size={22} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="workers"
        options={{
          title: t.workers,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="people" size={22} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.profile,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="business" size={22} color={color} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
