import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { radius } from '../theme/tokens';

export const AnimatedCard: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  delay?: number;
}> = ({ children, style, delay = 0 }) => {
  const { colors } = useAuth();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 240, useNativeDriver: true }),
      ]).start();
    }, delay);
    return () => clearTimeout(timer);
  }, [delay, opacity, translateY]);

  return (
    <Animated.View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 16,
          marginBottom: 12,
          shadowColor: '#0F172A',
          shadowOpacity: 0.05,
          shadowRadius: 8,
          elevation: 2,
          opacity,
          transform: [{ translateY }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
};

export const AnimatedButton: React.FC<{
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  disabled?: boolean;
}> = ({ title, onPress, variant = 'primary', disabled }) => {
  const { colors } = useAuth();
  const scale = useRef(new Animated.Value(1)).current;

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'secondary'
      ? colors.secondary
      : 'transparent';

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => {
          Animated.spring(scale, { toValue: 0.97, useNativeDriver: true }).start();
        }}
        onPressOut={() => {
          Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();
        }}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={{
          backgroundColor: bg,
          borderRadius: radius.md,
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: colors.primary,
          paddingVertical: 14,
          paddingHorizontal: 12,
          alignItems: 'center',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.78}
          style={{
            color: variant === 'outline' ? colors.primary : '#FFFFFF',
            fontWeight: '700',
            fontSize: 14,
          }}
        >
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

export const SkeletonCard: React.FC = () => {
  const { colors } = useAuth();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
        marginBottom: 12,
      }}
    >
      <View style={{ height: 14, width: '60%', backgroundColor: colors.border, borderRadius: 6, marginBottom: 10 }} />
      <View style={{ height: 12, width: '85%', backgroundColor: colors.border, borderRadius: 6, marginBottom: 8 }} />
      <View style={{ height: 12, width: '40%', backgroundColor: colors.border, borderRadius: 6 }} />
    </View>
  );
};
