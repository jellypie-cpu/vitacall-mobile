import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PopupTone, useToastStore } from '../store/toastStore';
import { COLORS } from '../constants/theme';

const TONE_META: Record<
  PopupTone,
  { bg: string; border: string; icon: keyof typeof Ionicons.glyphMap; iconColor: string }
> = {
  success: {
    bg: '#FFFFFF',
    border: COLORS.success,
    icon: 'checkmark-circle',
    iconColor: COLORS.success,
  },
  info: {
    bg: '#FFFFFF',
    border: COLORS.info,
    icon: 'information-circle',
    iconColor: COLORS.info,
  },
  warning: {
    bg: '#FFFFFF',
    border: COLORS.warning,
    icon: 'alert-circle',
    iconColor: COLORS.warning,
  },
  danger: {
    bg: '#FFFFFF',
    border: COLORS.danger,
    icon: 'close-circle',
    iconColor: COLORS.danger,
  },
};

export function PopupToast() {
  const current = useToastStore((s) => s.current);
  const hidePopup = useToastStore((s) => s.hidePopup);

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;

  useEffect(() => {
    if (!current) return;
    opacity.setValue(0);
    translateY.setValue(-20);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [current, opacity, translateY]);

  if (!current) return null;

  const meta = TONE_META[current.tone];

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: meta.bg,
            borderLeftColor: meta.border,
            opacity,
            transform: [{ translateY }],
          },
        ]}
        testID="popup-toast"
      >
        <Ionicons name={meta.icon} size={22} color={meta.iconColor} />
        <View style={styles.textCol}>
          <Text style={styles.title}>{current.title}</Text>
          {current.message ? <Text style={styles.message}>{current.message}</Text> : null}
        </View>
        <Pressable onPress={hidePopup} hitSlop={8} accessibilityLabel="Dismiss message">
          <Ionicons name="close" size={18} color={COLORS.textMuted} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 52,
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 6,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  message: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
});
