import React, { useEffect } from 'react';
import { Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useAuth } from '../context/AuthContext';
import { radius } from '../theme/tokens';

export const AnimatedCard: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  delay?: number;
}> = ({ children, style, delay = 0 }) => {
  const { colors } = useAuth();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(reduced ? 1 : 0);
  const translateY = useSharedValue(reduced ? 0 : 12);

  useEffect(() => {
    if (reduced) return;
    const timer = setTimeout(() => {
      opacity.value = withTiming(1, { duration: 240 });
      translateY.value = withTiming(0, { duration: 240 });
    }, delay);
    return () => clearTimeout(timer);
  }, [delay, reduced]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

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
        },
        animStyle,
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
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'secondary'
      ? colors.secondary
      : 'transparent';

  return (
    <Animated.View style={animStyle}>
      <Pressable
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => {
          if (!reduced) scale.value = withSpring(0.97);
        }}
        onPressOut={() => {
          if (!reduced) scale.value = withSpring(1);
        }}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={{
          backgroundColor: bg,
          borderRadius: radius.md,
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: colors.primary,
          paddingVertical: 14,
          paddingHorizontal: 18,
          alignItems: 'center',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Text
          style={{
            color: variant === 'outline' ? colors.primary : '#FFFFFF',
            fontWeight: '700',
            fontSize: 15,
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
      <View style={{ height: 16, width: '55%', backgroundColor: colors.border, borderRadius: 6, marginBottom: 10 }} />
      <View style={{ height: 12, width: '80%', backgroundColor: colors.border, borderRadius: 6, marginBottom: 8 }} />
      <View style={{ height: 12, width: '40%', backgroundColor: colors.border, borderRadius: 6 }} />
    </View>
  );
};
