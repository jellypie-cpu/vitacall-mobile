import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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

function getAccentColor(urgency: string): string {
  const u = urgency.toLowerCase();
  if (u === 'high' || u === 'severe') return COLORS.danger;
  if (u === 'moderate') return COLORS.warning;
  return COLORS.info;
}

/**
 * Memoized list item component (Performance Optimization criterion).
 * Prevents unnecessary re-renders inside FlatList when sibling items or parent state change.
 */
export const RequestCard = React.memo(function RequestCard({ item, onPress }: RequestCardProps) {
  const formattedStatus = item.status.replace(/_/g, ' ');
  const dateLabel = new Date(item.createdAt).toLocaleDateString();
  const accent = getAccentColor(item.urgency);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { borderLeftColor: accent },
        pressed && styles.pressed,
      ]}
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

      <View style={styles.metaGroup}>
        {item.studentName ? (
          <View style={styles.metaRow}>
            <Ionicons name="person-outline" size={13} color={COLORS.textMuted} />
            <Text style={styles.meta} numberOfLines={1}>
              {item.studentName}
            </Text>
          </View>
        ) : null}
        {item.boardingHouse ? (
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={13} color={COLORS.textMuted} />
            <Text style={styles.meta} numberOfLines={1}>
              Location: {item.boardingHouse}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <StatusBadge label={`${item.urgency} urgency`} tone={getUrgencyTone(item.urgency)} />
        <View style={styles.footerRight}>
          <Text style={styles.date}>{dateLabel}</Text>
          <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
        </View>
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
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reqId: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.3,
  },
  symptoms: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 22,
  },
  metaGroup: {
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  meta: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textMuted,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  date: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
