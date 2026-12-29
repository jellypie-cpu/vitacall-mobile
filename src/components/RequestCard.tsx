import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CheckupRequest, UserRole } from '../types/models';
import { COLORS } from '../constants/theme';
import { StatusBadge } from './StatusBadge';

interface RequestCardProps {
  item: CheckupRequest;
  viewerRole?: UserRole;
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

function formatTimeAgo(iso: string): string {
  const created = new Date(iso).getTime();
  if (Number.isNaN(created)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - created) / 60_000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function getQuickCtaLabel(status: string, viewerRole?: UserRole): string | null {
  const s = status.toLowerCase();
  if (viewerRole === 'doctor') {
    if (s === 'awaiting_doctor_validation') return 'Review & Sign →';
    if (s === 'pending') return 'Assign Nurse →';
  }
  if (viewerRole === 'personnel') {
    if (s === 'assigned' || s === 'en_route' || s === 'in_progress' || s === 'returned_to_nurse') {
      return 'Open Visit →';
    }
  }
  return null;
}

/**
 * Memoized list item component (Performance Optimization criterion).
 */
export const RequestCard = React.memo(function RequestCard({
  item,
  viewerRole,
  onPress,
}: RequestCardProps) {
  const formattedStatus = item.status.replace(/_/g, ' ');
  const dateLabel = new Date(item.createdAt).toLocaleDateString();
  const timeAgo = formatTimeAgo(item.createdAt);
  const accent = getAccentColor(item.urgency);
  const ctaLabel = getQuickCtaLabel(item.status, viewerRole);
  const hasTemp =
    item.temperature !== undefined &&
    item.temperature !== null &&
    String(item.temperature).trim() !== '';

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
      {/* Top row: Request ID + Grouped Status & Urgency badges */}
      <View style={styles.header}>
        <Text style={styles.reqId}>{item.id}</Text>
        <View style={styles.badgeGroup}>
          <StatusBadge label={formattedStatus} tone={getStatusTone(item.status)} />
          <StatusBadge label={`${item.urgency} urgency`} tone={getUrgencyTone(item.urgency)} />
        </View>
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
        {hasTemp ? (
          <View style={styles.vitalPill}>
            <Ionicons name="thermometer-outline" size={13} color={COLORS.danger} />
            <Text style={styles.vitalText}>Reported Temp: {item.temperature}°C</Text>
          </View>
        ) : null}
      </View>

      {/* Footer: Date + Time Elapsed on left, Action Pill or Chevron on right */}
      <View style={styles.footer}>
        <Text style={styles.date}>
          {dateLabel}
          {timeAgo ? ` • ${timeAgo}` : ''}
        </Text>
        {ctaLabel ? (
          <View style={styles.ctaPill} testID={`request-cta-${item.id}`}>
            <Text style={styles.ctaPillText}>{ctaLabel}</Text>
          </View>
        ) : (
          <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
        )}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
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
    alignItems: 'flex-start',
    gap: 8,
  },
  reqId: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.3,
    marginTop: 2,
  },
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    flex: 1,
  },
  symptoms: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 22,
  },
  metaGroup: {
    gap: 5,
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
  vitalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: COLORS.dangerSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 2,
  },
  vitalText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.danger,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  date: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  ctaPill: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  ctaPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
