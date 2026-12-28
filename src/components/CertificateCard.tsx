import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MedicalCertificate } from '../types/models';
import { COLORS } from '../constants/theme';
import { StatusBadge } from './StatusBadge';

interface CertificateCardProps {
  item: MedicalCertificate;
  onPress: (item: MedicalCertificate) => void;
}

export const CertificateCard = React.memo(function CertificateCard({
  item,
  onPress,
}: CertificateCardProps) {
  const tone =
    item.status === 'valid' || item.status === 'issued'
      ? 'success'
      : item.status === 'revoked'
      ? 'danger'
      : 'warning';

  return (
    <Pressable style={styles.card} onPress={() => onPress(item)} testID={`cert-card-${item.id}`}>
      <View style={styles.row}>
        <Text style={styles.code}>{item.verificationCode}</Text>
        <StatusBadge label={item.status} tone={tone} />
      </View>
      <Text style={styles.name}>{item.studentName}</Text>
      {item.excusedDates ? (
        <Text style={styles.meta}>Excused: {item.excusedDates}</Text>
      ) : null}
      <Text style={styles.meta}>
        Physician: {item.approverName || 'Pending Doctor Validation'}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  code: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  meta: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
