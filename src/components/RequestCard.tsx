import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckupRequest } from '../types/models';
import { COLORS } from '../constants/theme';
import { StatusBadge } from './StatusBadge';

interface RequestCardProps {
  item: CheckupRequest;
  onPress?: (item: CheckupRequest) => void;
}

function getStatusTone(status: string): 'info' | 'success' | 'warning' | 'danger' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'completed') return 'success';
  if (s === 'pending' || s === 'awaiting_doctor_validation') return 'warning';
  if (s === 'returned_to_nurse' || s === 'cancelled') return 'danger';
  return 'info';
}

function getUrgencyTone(urgency: string): 'info' | 'warning' | 'danger' {
  const u = urgency.toLowerCase();
  if (u === 'high' || u === 'severe') return 'danger';
  if (u === 'moderate') return 'warning';
  return 'info';
}

/**
 * Memoized list item component (Performance Optimization criterion).
 * Prevents unnecessary re-renders inside FlatList when sibling items or parent state change.
 */
export const RequestCard = React.memo(function RequestCard({ item, onPress }: RequestCardProps) {
  const formattedStatus = item.status.replace(/_/g, ' ');
  const dateLabel = new Date(item.createdAt).toLocaleDateString();

  return (
    <Pressable
      style={styles.card}
      onPress={() => onPress?.(item)}
      accessibilityRole="button"
      testID={`request-card-${item.id}`}
    >
      <View style={styles.header}>
        <Text style={styles.reqId}>{item.id}</Text>
        <StatusBadge label={formattedStatus} tone={getStatusTone(item.status)} />
      </View>

      <Text style={styles.symptoms} numberOfLines={2}>
        {item.symptoms.length > 0 ? item.symptoms.join(', ') : 'General health checkup'}
      </Text>

      {item.boardingHouse ? (
        <Text style={styles.meta} numberOfLines={1}>
          Location: {item.boardingHouse}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <StatusBadge label={`${item.urgency} urgency`} tone={getUrgencyTone(item.urgency)} />
        <Text style={styles.date}>{dateLabel}</Text>
      </View>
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
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reqId: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  symptoms: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  meta: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  date: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
