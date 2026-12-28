import { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmTone, useConfirmStore } from '../store/confirmStore';
import { COLORS } from '../constants/theme';

const TONE_CONFIG: Record<
  ConfirmTone,
  {
    icon: keyof typeof Ionicons.glyphMap;
    iconBg: string;
    iconColor: string;
    btnBg: string;
  }
> = {
  primary: {
    icon: 'help-circle',
    iconBg: COLORS.infoSoft,
    iconColor: COLORS.info,
    btnBg: COLORS.navy,
  },
  success: {
    icon: 'shield-checkmark',
    iconBg: COLORS.successSoft,
    iconColor: COLORS.success,
    btnBg: COLORS.success,
  },
  warning: {
    icon: 'alert-circle',
    iconBg: COLORS.warningSoft,
    iconColor: COLORS.warning,
    btnBg: COLORS.warning,
  },
  danger: {
    icon: 'warning',
    iconBg: COLORS.dangerSoft,
    iconColor: COLORS.danger,
    btnBg: COLORS.danger,
  },
};

export function ConfirmDialog() {
  const current = useConfirmStore((s) => s.current);
  const closeConfirm = useConfirmStore((s) => s.closeConfirm);

  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    if (!current) return;
    opacity.setValue(0);
    scale.setValue(0.94);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 8,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();
  }, [current, opacity, scale]);

  if (!current) return null;

  const tone = current.tone ?? 'primary';
  const meta = TONE_CONFIG[tone];

  const handleCancel = () => {
    const cb = current.onCancel;
    closeConfirm();
    cb?.();
  };

  const handleConfirm = () => {
    const cb = current.onConfirm;
    closeConfirm();
    void cb();
  };

  return (
    <Modal transparent visible animationType="none" onRequestClose={handleCancel}>
      <Animated.View style={[styles.backdrop, { opacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleCancel} />
        <Animated.View
          style={[styles.dialog, { transform: [{ scale }] }]}
          testID="confirm-dialog"
        >
          <View style={[styles.iconWrap, { backgroundColor: meta.iconBg }]}>
            <Ionicons name={meta.icon} size={26} color={meta.iconColor} />
          </View>
          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.message}>{current.message}</Text>

          <View style={styles.actions}>
            <Pressable
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
              onPress={handleCancel}
              testID="confirm-dialog-cancel"
            >
              <Text style={styles.cancelText}>{current.cancelLabel || 'Cancel'}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.confirmBtn,
                { backgroundColor: meta.btnBg },
                pressed && styles.pressed,
              ]}
              onPress={handleConfirm}
              testID="confirm-dialog-confirm"
            >
              <Text style={styles.confirmText}>{current.confirmLabel || 'Confirm'}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.navy,
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
