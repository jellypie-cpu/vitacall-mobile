import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { DashboardStackParamList, MainTabParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { useToastStore } from '../store/toastStore';
import { CheckupRequest } from '../types/models';
import { RequestCard } from '../components/RequestCard';
import { EmptyStateView, ErrorStateView, LoadingView } from '../components/StateViews';
import { COLORS } from '../constants/theme';

type Props = CompositeScreenProps<
  NativeStackScreenProps<DashboardStackParamList, 'DashboardHome'>,
  BottomTabScreenProps<MainTabParamList>
>;

export function DashboardScreen({ navigation }: Props) {
  const user = useAuthStore((s) => s.user);
  const requests = useRequestStore((s) => s.requests);
  const certificates = useRequestStore((s) => s.certificates);
  const announcements = useRequestStore((s) => s.announcements);
  const notifications = useRequestStore((s) => s.notifications);
  const loading = useRequestStore((s) => s.loading);
  const submitting = useRequestStore((s) => s.submitting);
  const error = useRequestStore((s) => s.error);
  const cacheHitCount = useRequestStore((s) => s.cacheHitCount);
  const lastFetchDurationMs = useRequestStore((s) => s.lastFetchDurationMs);
  const fetchDashboardData = useRequestStore((s) => s.fetchDashboardData);
  const postAnnouncement = useRequestStore((s) => s.postAnnouncement);
  const dismissNotification = useRequestStore((s) => s.dismissNotification);

  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'assigned' | 'to_sign' | 'completed' | 'cancelled'
  >('all');

  useEffect(() => {
    void fetchDashboardData(false);
  }, [fetchDashboardData]);

  const handlePostAnnouncement = async () => {
    if (!annTitle.trim() || !annMessage.trim()) return;
    await postAnnouncement(annTitle, annMessage);
    setAnnTitle('');
    setAnnMessage('');
    setShowAnnouncementForm(false);
    useToastStore
      .getState()
      .showPopup('Advisory Published', 'Your campus health advisory is now live.', 'success');
  };

  const handleRefresh = useCallback(() => {
    void fetchDashboardData(true);
  }, [fetchDashboardData]);

  const handleOpenRequest = useCallback(
    (item: CheckupRequest) => {
      navigation.navigate('RequestDetail', { requestId: item.id });
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }: { item: CheckupRequest }) => (
      <RequestCard item={item} onPress={handleOpenRequest} />
    ),
    [handleOpenRequest]
  );

  const keyExtractor = useCallback((item: CheckupRequest) => item.id, []);

  if (loading && requests.length === 0) {
    return <LoadingView message="Loading your VitaCall health portal..." />;
  }

  if (error && requests.length === 0) {
    return <ErrorStateView message={error} onRetry={handleRefresh} />;
  }

  const role = user?.role ?? 'requester';
  const visibleRequests =
    role === 'requester'
      ? requests
      : requests.filter((r) => r.status.toLowerCase() !== 'cancelled');

  const pendingCount = visibleRequests.filter((r) => r.status === 'pending').length;
  const awaitingCount = visibleRequests.filter(
    (r) => r.status === 'awaiting_doctor_validation'
  ).length;
  const assignedCount = visibleRequests.filter(
    (r) =>
      r.status === 'assigned' ||
      r.status === 'en_route' ||
      r.status === 'in_progress' ||
      r.status === 'returned_to_nurse'
  ).length;
  const completedCount = visibleRequests.filter((r) => r.status === 'completed').length;
  const cancelledCount = visibleRequests.filter((r) => r.status === 'cancelled').length;

  const sectionLabel =
    role === 'doctor'
      ? `Doctor Triage & Validation Queue (${visibleRequests.length})`
      : role === 'personnel'
      ? `Nurse Dispatch Queue (${visibleRequests.length})`
      : role === 'admin'
      ? `Active Campus Checkup Requests (${visibleRequests.length})`
      : `Checkup Requests (${visibleRequests.length})`;

  const roleDisplay =
    role === 'doctor'
      ? 'CAMPUS PHYSICIAN'
      : role === 'personnel'
      ? 'CAMPUS NURSE'
      : role === 'admin'
      ? 'CLINIC DIRECTOR'
      : 'BOARDING STUDENT';

  const filterTabs: Array<{
    key: 'all' | 'pending' | 'assigned' | 'to_sign' | 'completed' | 'cancelled';
    label: string;
    count: number;
  }> =
    role === 'requester'
      ? [
          { key: 'all', label: 'All', count: visibleRequests.length },
          { key: 'pending', label: 'Pending', count: pendingCount },
          { key: 'assigned', label: 'Assigned', count: assignedCount + awaitingCount },
          { key: 'completed', label: 'Completed', count: completedCount },
          { key: 'cancelled', label: 'Cancelled', count: cancelledCount },
        ]
      : [
          { key: 'all', label: 'All', count: visibleRequests.length },
          { key: 'pending', label: 'Pending', count: pendingCount },
          { key: 'assigned', label: 'Assigned', count: assignedCount },
          { key: 'to_sign', label: 'To Sign', count: awaitingCount },
          { key: 'completed', label: 'Signed', count: completedCount },
        ];

  const filteredRequests =
    statusFilter === 'all'
      ? visibleRequests
      : visibleRequests.filter((r) => {
          if (statusFilter === 'pending') return r.status === 'pending';
          if (statusFilter === 'assigned') {
            return (
              r.status === 'assigned' ||
              r.status === 'en_route' ||
              r.status === 'in_progress' ||
              r.status === 'returned_to_nurse' ||
              (role === 'requester' && r.status === 'awaiting_doctor_validation')
            );
          }
          if (statusFilter === 'to_sign') return r.status === 'awaiting_doctor_validation';
          if (statusFilter === 'cancelled') return r.status === 'cancelled';
          return r.status === 'completed';
        });

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.rolePill}>
            <Text style={styles.rolePillText}>{roleDisplay}</Text>
          </View>
          <Text style={styles.perfTag}>
            {lastFetchDurationMs !== null ? `${lastFetchDurationMs}ms` : ''} • Cache: {cacheHitCount}
          </Text>
        </View>
        <Text style={styles.welcome}>Welcome, {user?.name ?? 'Boarding Student'}</Text>
        <Text style={styles.meta}>
          {user?.boardingHouse || 'USTP Villanueva Campus'}
        </Text>
        <View style={styles.heroRow}>
          {role === 'requester' ? (
            <Pressable
              style={styles.ctaBtn}
              onPress={() => navigation.navigate('RequestCheckup')}
            >
              <Text style={styles.ctaText}>+ Request Checkup</Text>
            </Pressable>
          ) : role === 'admin' ? (
            <Pressable
              style={styles.ctaBtn}
              onPress={() => setShowAnnouncementForm((v) => !v)}
            >
              <Text style={styles.ctaText}>
                {showAnnouncementForm ? 'Close Advisory' : '+ Post Advisory'}
              </Text>
            </Pressable>
          ) : (
            <Text style={styles.roleSummary}>
              {role === 'doctor'
                ? `Pending: ${pendingCount} • Awaiting Sign-Off: ${awaitingCount}`
                : `Active Visits / Follow-up: ${assignedCount}`}
            </Text>
          )}
        </View>
      </View>

      {role === 'admin' ? (
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{pendingCount}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{assignedCount + awaitingCount}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{completedCount}</Text>
            <Text style={styles.statLabel}>Signed</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{certificates.length}</Text>
            <Text style={styles.statLabel}>Certs</Text>
          </View>
        </View>
      ) : null}

      {role === 'admin' && showAnnouncementForm ? (
        <View style={styles.annForm}>
          <Text style={styles.advisoryTitle}>Broadcast Health Advisory</Text>
          <TextInput
            style={styles.annInput}
            placeholder="Advisory title"
            value={annTitle}
            onChangeText={setAnnTitle}
          />
          <TextInput
            style={styles.annInput}
            placeholder="Message for boarding students..."
            value={annMessage}
            onChangeText={setAnnMessage}
          />
          <Pressable
            style={styles.annSubmitBtn}
            onPress={() => void handlePostAnnouncement()}
            disabled={submitting}
          >
            <Text style={styles.annSubmitText}>Publish Advisory</Text>
          </Pressable>
        </View>
      ) : null}

      {notifications.length > 0 ? (
        <View style={styles.notifBanner} testID="notification-banner">
          <View style={styles.notifTextCol}>
            <Text style={styles.notifTitle}>{notifications[0].title}</Text>
            <Text style={styles.notifBody} numberOfLines={2}>
              {notifications[0].message}
            </Text>
          </View>
          <Pressable
            style={styles.notifDismissBtn}
            onPress={() => void dismissNotification(notifications[0].id)}
          >
            <Text style={styles.notifDismissText}>Dismiss</Text>
          </Pressable>
        </View>
      ) : null}

      {announcements.length > 0 ? (
        <View style={styles.advisory}>
          <Text style={styles.advisoryTitle}>{announcements[0].title}</Text>
          <Text style={styles.advisoryBody} numberOfLines={2}>
            {announcements[0].message}
          </Text>
        </View>
      ) : null}

      {error && requests.length > 0 ? (
        <View style={styles.refreshErrorBanner} testID="refresh-error-banner">
          <Text style={styles.refreshErrorText}>{error}</Text>
          <Pressable onPress={handleRefresh} style={styles.refreshRetryBtn}>
            <Text style={styles.refreshRetryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>{sectionLabel}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={({ pressed }) => [
                styles.filterChip,
                active && styles.filterChipActive,
                pressed && styles.filterPressed,
              ]}
              onPress={() => setStatusFilter(tab.key)}
              testID={`filter-tab-${tab.key}`}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {tab.label}
              </Text>
              <View style={[styles.filterBadge, active && styles.filterBadgeActive]}>
                <Text style={[styles.filterBadgeText, active && styles.filterBadgeTextActive]}>
                  {tab.count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={filteredRequests}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={filteredRequests.length === 0 ? styles.emptyContainer : styles.list}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={COLORS.navy} />
        }
        ListEmptyComponent={
          role === 'requester' ? (
            <EmptyStateView
              title="No checkup requests yet"
              subtitle="Feeling unwell in your boarding house? Submit an off-site checkup request anytime."
              actionLabel="Request Checkup Now"
              onAction={() => navigation.navigate('RequestCheckup')}
            />
          ) : (
            <EmptyStateView
              title="No requests in this queue"
              subtitle="Student boarding house checkup requests matching this filter will appear here."
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 16 },
  hero: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 18,
    gap: 6,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  rolePill: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  rolePillText: { fontSize: 10, fontWeight: '800', color: COLORS.gold, letterSpacing: 0.5 },
  welcome: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  meta: { fontSize: 12, color: '#CBD5E1' },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  ctaBtn: {
    backgroundColor: COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  ctaText: { color: COLORS.navy, fontWeight: '800', fontSize: 13 },
  roleSummary: { color: COLORS.gold, fontWeight: '700', fontSize: 12 },
  perfTag: { color: '#94A3B8', fontSize: 11 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statNum: { fontSize: 18, fontWeight: '800', color: COLORS.navy },
  statLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  annForm: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
    marginBottom: 12,
  },
  annInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.text,
  },
  annSubmitBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  annSubmitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  notifBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.goldSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  notifTextCol: { flex: 1, gap: 2 },
  notifTitle: { fontSize: 13, fontWeight: '800', color: COLORS.navy },
  notifBody: { fontSize: 12, color: COLORS.navyLight },
  notifDismissBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  notifDismissText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  advisory: {
    backgroundColor: COLORS.infoSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 3,
  },
  advisoryTitle: { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  advisoryBody: { fontSize: 12, color: COLORS.navyLight },
  refreshErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  refreshErrorText: { flex: 1, fontSize: 12, fontWeight: '600', color: COLORS.danger },
  refreshRetryBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  refreshRetryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  filterScroll: {
    flexGrow: 0,
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  filterPressed: {
    opacity: 0.85,
  },
  filterText: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  filterTextActive: { color: '#FFFFFF' },
  filterBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.28)',
  },
  filterBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.textMuted },
  filterBadgeTextActive: { color: COLORS.gold },
  list: { paddingBottom: 24 },
  emptyContainer: { flexGrow: 1 },
});
