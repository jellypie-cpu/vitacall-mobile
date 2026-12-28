import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';

interface StatusBadgeProps {
  label: string;
  tone?: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
}

const TONE_STYLES = {
  info: { bg: COLORS.infoSoft, fg: COLORS.info },
  success: { bg: COLORS.successSoft, fg: COLORS.success },
  warning: { bg: COLORS.warningSoft, fg: COLORS.warning },
  danger: { bg: COLORS.dangerSoft, fg: COLORS.danger },
  neutral: { bg: '#F1F5F9', fg: COLORS.textMuted },
} as const;

export const StatusBadge = React.memo(function StatusBadge({
  label,
  tone = 'info',
}: StatusBadgeProps) {
  const palette = TONE_STYLES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.fg }]}>{label.toUpperCase()}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
