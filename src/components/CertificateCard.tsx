import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MedicalCertificate } from '../types/models';
import { COLORS } from '../constants/theme';
import { getCertificateBadge } from '../utils/helpers';
import { StatusBadge } from './StatusBadge';

interface CertificateCardProps {
  item: MedicalCertificate;
  onPress: (item: MedicalCertificate) => void;
}

export const CertificateCard = React.memo(function CertificateCard({
  item,
  onPress,
}: CertificateCardProps) {
  const badge = getCertificateBadge(item);
  const accent =
    badge.tone === 'success'
      ? COLORS.success
      : badge.tone === 'danger'
      ? COLORS.danger
      : COLORS.warning;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { borderLeftColor: accent },
        pressed && styles.pressed,
      ]}
      onPress={() => onPress(item)}
      testID={`cert-card-${item.id}`}
    >
      <View style={styles.row}>
        <Text style={styles.code}>{item.verificationCode}</Text>
        <StatusBadge label={badge.label} tone={badge.tone} />
      </View>
      <Text style={styles.name}>{item.studentName}</Text>
      {item.excusedDates ? (
        <Text style={styles.meta}>Excused: {item.excusedDates}</Text>
      ) : null}
      <View style={styles.footer}>
        <Text style={styles.meta} numberOfLines={1}>
          Physician: {item.approverName || 'Pending Doctor Validation'}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    gap: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  pressed: {
    opacity: 0.9,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  code: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
    letterSpacing: 0.4,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  meta: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textMuted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
});
