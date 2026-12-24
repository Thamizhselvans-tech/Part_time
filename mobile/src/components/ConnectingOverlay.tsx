import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type ConnectionAnimState = 'idle' | 'connecting' | 'synchronizing' | 'success' | 'failure';

interface ConnectingOverlayProps {
  visible: boolean;
  state: ConnectionAnimState;
  title?: string;
  subtitle?: string;
  errorMessage?: string;
  onBack?: () => void;
  onRetry?: () => void;
}

export const ConnectingOverlay: React.FC<ConnectingOverlayProps> = ({
  visible,
  state,
  title,
  subtitle,
  errorMessage,
  onBack,
  onRetry,
}) => {
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const syncSlide = useRef(new Animated.Value(0)).current;
  const successScale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (!visible) return;
    if (state === 'connecting' || state === 'synchronizing') {
      const anim1 = Animated.loop(
        Animated.timing(ring1, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        })
      );
      const anim2 = Animated.loop(
        Animated.sequence([
          Animated.delay(600),
          Animated.timing(ring2, {
            toValue: 1,
            duration: 1800,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      const pulseAnim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.07, duration: 700, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        ])
      );
      anim1.start();
      anim2.start();
      pulseAnim.start();

      if (state === 'synchronizing') {
        Animated.loop(
          Animated.sequence([
            Animated.timing(syncSlide, { toValue: 1, duration: 600, useNativeDriver: true }),
            Animated.timing(syncSlide, { toValue: 0, duration: 600, useNativeDriver: true }),
          ])
        ).start();
      }
      return () => {
        anim1.stop();
        anim2.stop();
        pulseAnim.stop();
        ring1.setValue(0);
        ring2.setValue(0);
      };
    }

    if (state === 'success') {
      successScale.setValue(0.6);
      Animated.spring(successScale, {
        toValue: 1,
        friction: 5,
        tension: 90,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, state, ring1, ring2, pulse, syncSlide, successScale]);

  if (!visible || state === 'idle') return null;

  const ring1Scale = ring1.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] });
  const ring1Opacity = ring1.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] });
  const ring2Scale = ring2.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] });
  const ring2Opacity = ring2.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0] });
  const dotTranslate = syncSlide.interpolate({ inputRange: [0, 1], outputRange: [-10, 10] });

  const statusHeading =
    title ||
    (state === 'connecting'
      ? 'Connecting to WorkConnect...'
      : state === 'synchronizing'
      ? 'Synchronizing Details...'
      : state === 'success'
      ? 'Completed Successfully'
      : 'Connection Failed');

  const statusSub =
    subtitle ||
    (state === 'connecting'
      ? 'Securing your request with verified WorkConnect servers'
      : state === 'synchronizing'
      ? 'Matching availability & updating your profile'
      : state === 'success'
      ? 'Everything is synced and confirmed'
      : errorMessage || 'Unable to complete the request. Please try again.');

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onBack}>
      <View style={styles.container}>
        {onBack && (
          <Pressable onPress={onBack} style={styles.backBtn} accessibilityLabel="Go back">
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M15 18l-6-6 6-6"
                stroke="#142B5E"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        )}

        <View style={styles.centerStage}>
          {(state === 'connecting' || state === 'synchronizing') && (
            <>
              <Animated.View
                style={[styles.ring, { transform: [{ scale: ring1Scale }], opacity: ring1Opacity }]}
              />
              <Animated.View
                style={[styles.ring, { transform: [{ scale: ring2Scale }], opacity: ring2Opacity }]}
              />
            </>
          )}

          {state === 'connecting' && (
            <Animated.View style={[styles.centerBadge, { transform: [{ scale: pulse }] }]}>
              <Text style={styles.badgeText}>WC</Text>
            </Animated.View>
          )}

          {state === 'synchronizing' && (
            <View style={styles.syncRow}>
              <View style={styles.syncNode}>
                <Text style={styles.syncNodeText}>WC</Text>
              </View>
              <Animated.View style={[styles.syncDot, { transform: [{ translateX: dotTranslate }] }]} />
              <View style={[styles.syncNode, { backgroundColor: '#2563EB' }]}>
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M20 7l-8 8-4-4"
                    stroke="#FFFFFF"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
            </View>
          )}

          {state === 'success' && (
            <Animated.View style={[styles.successCircle, { transform: [{ scale: successScale }] }]}>
              <Svg width={38} height={38} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M20 6L9 17l-5-5"
                  stroke="#FFFFFF"
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Animated.View>
          )}

          {state === 'failure' && (
            <View style={styles.failCircle}>
              <Svg width={34} height={34} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M18 6L6 18M6 6l12 12"
                  stroke="#FFFFFF"
                  strokeWidth={2.8}
                  strokeLinecap="round"
                />
              </Svg>
            </View>
          )}
        </View>

        <View style={styles.textBlock}>
          <Text style={styles.title}>{statusHeading}</Text>
          <Text style={styles.subtitle}>{statusSub}</Text>

          {state === 'failure' && onRetry && (
            <Pressable onPress={onRetry} style={styles.retryBtn}>
              <Text style={styles.retryText}>Try Again</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  backBtn: {
    position: 'absolute',
    top: 52,
    left: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerStage: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  ring: {
    position: 'absolute',
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2,
    borderColor: '#2563EB',
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  centerBadge: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: '#142B5E',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 1,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  syncNode: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#142B5E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncNodeText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  syncDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2563EB',
  },
  successCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  failCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#142B5E',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 22,
    backgroundColor: '#2563EB',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 14,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
