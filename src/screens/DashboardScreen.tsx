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
import { Ionicons } from '@expo/vector-icons';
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

type FilterKey = 'all' | 'pending' | 'assigned' | 'to_sign' | 'completed' | 'cancelled';

interface BentoMetric {
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
}

export function DashboardScreen({ navigation }: Props) {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const requests = useRequestStore((s) => s.requests);
  const certificates = useRequestStore((s) => s.certificates);
  const announcements = useRequestStore((s) => s.announcements);
  const notifications = useRequestStore((s) => s.notifications);
  const loading = useRequestStore((s) => s.loading);
  const submitting = useRequestStore((s) => s.submitting);
  const error = useRequestStore((s) => s.error);
  const fetchDashboardData = useRequestStore((s) => s.fetchDashboardData);
  const postAnnouncement = useRequestStore((s) => s.postAnnouncement);
  const dismissNotification = useRequestStore((s) => s.dismissNotification);

  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterKey>('all');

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

  const role = user?.role ?? 'requester';

  const renderItem = useCallback(
    ({ item }: { item: CheckupRequest }) => (
      <RequestCard item={item} viewerRole={role} onPress={handleOpenRequest} />
    ),
    [handleOpenRequest, role]
  );

  const keyExtractor = useCallback((item: CheckupRequest) => item.id, []);

  if (loading && requests.length === 0) {
    return <LoadingView message="Loading your VitaCall health portal..." />;
  }

  if (error && requests.length === 0) {
    return <ErrorStateView message={error} onRetry={handleRefresh} />;
  }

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
      ? `Doctor Triage & Validation (${visibleRequests.length})`
      : role === 'personnel'
      ? `Nurse Dispatch Queue (${visibleRequests.length})`
      : role === 'admin'
      ? `Campus Checkup Requests (${visibleRequests.length})`
      : `My Checkup Requests (${visibleRequests.length})`;

  const roleDisplay =
    role === 'doctor'
      ? 'CAMPUS PHYSICIAN'
      : role === 'personnel'
      ? 'CAMPUS NURSE'
      : role === 'admin'
      ? 'CLINIC DIRECTOR'
      : 'BOARDING STUDENT';

  const bentoMetrics: BentoMetric[] =
    role === 'doctor'
      ? [
          {
            label: 'Pending Triage',
            value: pendingCount,
            icon: 'time-outline',
            iconBg: COLORS.warningSoft,
            iconColor: COLORS.warning,
          },
          {
            label: 'To Sign',
            value: awaitingCount,
            icon: 'create-outline',
            iconBg: COLORS.infoSoft,
            iconColor: COLORS.info,
          },
          {
            label: 'Signed',
            value: completedCount,
            icon: 'checkmark-circle-outline',
            iconBg: COLORS.successSoft,
            iconColor: COLORS.success,
          },
          {
            label: 'Certificates',
            value: certificates.length,
            icon: 'document-text-outline',
            iconBg: '#F1F5F9',
            iconColor: COLORS.navy,
          },
        ]
      : role === 'personnel'
      ? [
          {
            label: 'Assigned Visits',
            value: assignedCount,
            icon: 'medkit-outline',
            iconBg: COLORS.infoSoft,
            iconColor: COLORS.info,
          },
          {
            label: 'Awaiting Doctor',
            value: awaitingCount,
            icon: 'hourglass-outline',
            iconBg: COLORS.warningSoft,
            iconColor: COLORS.warning,
          },
          {
            label: 'Completed',
            value: completedCount,
            icon: 'checkmark-circle-outline',
            iconBg: COLORS.successSoft,
            iconColor: COLORS.success,
          },
          {
            label: 'Certificates',
            value: certificates.length,
            icon: 'document-text-outline',
            iconBg: '#F1F5F9',
            iconColor: COLORS.navy,
          },
        ]
      : [
          {
            label: 'Pending',
            value: pendingCount,
            icon: 'time-outline',
            iconBg: COLORS.warningSoft,
            iconColor: COLORS.warning,
          },
          {
            label: role === 'requester' ? 'In Progress' : 'Active Visits',
            value: assignedCount + awaitingCount,
            icon: 'pulse-outline',
            iconBg: COLORS.infoSoft,
            iconColor: COLORS.info,
          },
          {
            label: role === 'requester' ? 'Completed' : 'Signed',
            value: completedCount,
            icon: 'checkmark-circle-outline',
            iconBg: COLORS.successSoft,
            iconColor: COLORS.success,
          },
          {
            label: 'Certificates',
            value: certificates.length,
            icon: 'document-text-outline',
            iconBg: '#F1F5F9',
            iconColor: COLORS.navy,
          },
        ];

  const filterTabs: Array<{ key: FilterKey; label: string; count: number }> =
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

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Clean Minimalist Greeting Bento Card */}
      <View style={styles.heroCard}>
        <View style={styles.rolePill}>
          <Text style={styles.rolePillText}>{roleDisplay}</Text>
        </View>
        <Text style={styles.welcome}>Welcome, {user?.name ?? 'Boarding Student'}</Text>
        <Text style={styles.meta}>{user?.boardingHouse || 'USTP Villanueva Campus'}</Text>

        {role === 'requester' ? (
          <Pressable
            style={({ pressed }) => [styles.heroPrimaryBtn, pressed && styles.pressed]}
            onPress={() => navigation.navigate('RequestCheckup')}
          >
            <Ionicons name="add-circle" size={18} color={COLORS.navy} />
            <Text style={styles.heroPrimaryText}>Request Off-Site Checkup</Text>
          </Pressable>
        ) : role === 'doctor' ? (
          <View style={styles.doctorQuickRow}>
            <Pressable
              style={({ pressed }) => [styles.doctorPill, pressed && styles.pressed]}
              onPress={() => setStatusFilter('pending')}
              testID="doctor-pending-pill"
            >
              <Text style={styles.doctorPillText}>Pending: {pendingCount}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.doctorPill,
                styles.doctorPillGold,
                pressed && styles.pressed,
              ]}
              onPress={() => setStatusFilter('to_sign')}
              testID="doctor-awaiting-pill"
            >
              <Text style={styles.doctorPillGoldText}>Awaiting Sign-Off: {awaitingCount}</Text>
            </Pressable>
          </View>
        ) : role === 'personnel' ? (
          <View style={styles.dutySection}>
            <Text style={styles.dutyCaption}>MY DUTY AVAILABILITY</Text>
            <View style={styles.doctorQuickRow}>
              {(
                [
                  ['available', 'Available'],
                  ['dispatched', 'Dispatched'],
                  ['day_off', 'Day Off'],
                ] as const
              ).map(([statusKey, label]) => {
                const active = (user?.availabilityStatus ?? 'available') === statusKey;
                return (
                  <Pressable
                    key={statusKey}
                    style={({ pressed }) => [
                      styles.doctorPill,
                      active && styles.doctorPillGold,
                      pressed && styles.pressed,
                    ]}
                    onPress={async () => {
                      await updateProfile({ availabilityStatus: statusKey });
                      useToastStore
                        .getState()
                        .showPopup('Availability Updated', `Your status is now ${label}.`, 'info');
                    }}
                    testID={`nurse-duty-${statusKey}`}
                  >
                    <Text
                      style={active ? styles.doctorPillGoldText : styles.doctorPillText}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

      {/* Admin Bento Quick Actions: Separate Users, COR Validation, Reports & Advisory */}
      {role === 'admin' ? (
        <View style={styles.adminActionGrid}>
          <Pressable
            style={({ pressed }) => [styles.bentoActionCard, pressed && styles.pressed]}
            onPress={() => navigation.navigate('AdminUsers')}
            testID="admin-add-user-cta"
          >
            <View style={[styles.bentoIcon, { backgroundColor: COLORS.goldSoft }]}>
              <Ionicons name="people-outline" size={20} color={COLORS.navy} />
            </View>
            <Text style={styles.bentoActionTitle}>Users</Text>
            <Text style={styles.bentoActionSub}>Add &amp; manage accounts</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.bentoActionCard, pressed && styles.pressed]}
            onPress={() => navigation.navigate('AdminCor')}
            testID="admin-cor-cta"
          >
            <View style={[styles.bentoIcon, { backgroundColor: COLORS.warningSoft }]}>
              <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.warning} />
            </View>
            <Text style={styles.bentoActionTitle}>COR Validation</Text>
            <Text style={styles.bentoActionSub}>Review student PDFs</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.bentoActionCard, pressed && styles.pressed]}
            onPress={() => navigation.navigate('AdminReports')}
            testID="admin-reports-cta"
          >
            <View style={[styles.bentoIcon, { backgroundColor: COLORS.successSoft }]}>
              <Ionicons name="bar-chart-outline" size={20} color={COLORS.success} />
            </View>
            <Text style={styles.bentoActionTitle}>Reports</Text>
            <Text style={styles.bentoActionSub}>PDF, Excel &amp; Print</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.bentoActionCard, pressed && styles.pressed]}
            onPress={() => setShowAnnouncementForm((v) => !v)}
          >
            <View style={[styles.bentoIcon, { backgroundColor: COLORS.infoSoft }]}>
              <Ionicons name="megaphone-outline" size={20} color={COLORS.info} />
            </View>
            <Text style={styles.bentoActionTitle}>
              {showAnnouncementForm ? 'Close' : 'Advisory'}
            </Text>
            <Text style={styles.bentoActionSub}>Broadcast alert</Text>
          </Pressable>
        </View>
      ) : null}

      {role === 'admin' && showAnnouncementForm ? (
        <View style={styles.annForm}>
          <Text style={styles.advisoryTitle}>Broadcast Health Advisory</Text>
          <TextInput
            style={styles.annInput}
            placeholder="Advisory title"
            placeholderTextColor={COLORS.textMuted}
            value={annTitle}
            onChangeText={setAnnTitle}
          />
          <TextInput
            style={[styles.annInput, styles.annMulti]}
            placeholder="Message for boarding students..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            value={annMessage}
            onChangeText={setAnnMessage}
          />
          <Pressable
            style={({ pressed }) => [styles.annSubmitBtn, pressed && styles.pressed]}
            onPress={() => void handlePostAnnouncement()}
            disabled={submitting}
          >
            <Text style={styles.annSubmitText}>Publish Advisory</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 2x2 Bento Health Overview Grid (Admin Only) */}
      {role === 'admin' ? (
        <View style={styles.bentoGrid}>
          {bentoMetrics.map((m) => (
            <View key={m.label} style={styles.bentoTile}>
              <View style={[styles.bentoIcon, { backgroundColor: m.iconBg }]}>
                <Ionicons name={m.icon} size={18} color={m.iconColor} />
              </View>
              <Text style={styles.bentoValue}>{m.value}</Text>
              <Text style={styles.bentoLabel}>{m.label}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Interactive / Clickable Local Notification Banner */}
      {notifications.length > 0 ? (
        <Pressable
          style={({ pressed }) => [styles.notifBanner, pressed && styles.pressed]}
          testID="notification-banner"
          onPress={() => {
            const first = notifications[0];
            void dismissNotification(first.id);
            if (first.requestId) {
              navigation.navigate('RequestDetail', { requestId: first.requestId });
            } else if (first.actionType === 'cor_review') {
              navigation.navigate('AdminCor');
            } else if (first.actionType === 'cor_status') {
              navigation.navigate('RequestCheckup');
            }
          }}
        >
          <View style={styles.notifTextCol}>
            <Text style={styles.notifTitle}>{notifications[0].title}</Text>
            <Text style={styles.notifBody} numberOfLines={2}>
              {notifications[0].message}
            </Text>
            <Text style={styles.notifHint}>Tap to view ›</Text>
          </View>
          <Pressable
            style={styles.notifDismissBtn}
            onPress={(e) => {
              e.stopPropagation();
              void dismissNotification(notifications[0].id);
            }}
          >
            <Text style={styles.notifDismissText}>Dismiss</Text>
          </Pressable>
        </Pressable>
      ) : null}

      {/* Campus Health Advisory Bento Card */}
      {announcements.length > 0 ? (
        <View style={styles.advisory}>
          <View style={styles.advisoryHeader}>
            <Ionicons name="megaphone-outline" size={16} color={COLORS.info} />
            <Text style={styles.advisoryTitle} numberOfLines={1}>
              {announcements[0].title}
            </Text>
          </View>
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

      {/* Section Heading + Non-Cropped Horizontal Filter Pills (Hidden for Admin) */}
      {role !== 'admin' ? (
        <>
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
                    pressed && styles.pressed,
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
        </>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={role === 'admin' ? [] : filteredRequests}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={COLORS.navy} />
        }
        ListEmptyComponent={
          role === 'admin' ? undefined : role === 'requester' ? (
            <EmptyStateView
              title="No checkup requests here"
              subtitle="Submit an off-site checkup request anytime if you feel unwell in your boarding house."
              actionLabel="Request Checkup Now"
              onAction={() => navigation.navigate('RequestCheckup')}
            />
          ) : (
            <EmptyStateView
              title="No requests in this filter"
              subtitle="Student boarding house checkup requests matching this status will appear here."
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  list: { padding: 16, paddingBottom: 32 },
  headerContainer: { gap: 12, marginBottom: 12 },
  heroCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 22,
    padding: 20,
    gap: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 2,
  },
  rolePillText: { fontSize: 10, fontWeight: '800', color: COLORS.gold, letterSpacing: 0.6 },
  welcome: { fontSize: 21, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  meta: { fontSize: 13, color: '#CBD5E1' },
  heroPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 10,
  },
  heroPrimaryText: { color: COLORS.navy, fontWeight: '800', fontSize: 14 },
  dutySection: { marginTop: 10, gap: 4 },
  dutyCaption: { fontSize: 10, fontWeight: '700', color: '#94A3B8', letterSpacing: 0.6 },
  doctorQuickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  doctorPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  doctorPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  doctorPillGold: {
    backgroundColor: COLORS.gold,
    borderColor: COLORS.gold,
  },
  doctorPillGoldText: { color: COLORS.navy, fontSize: 12, fontWeight: '800' },
  adminActionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  bentoActionCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  bentoActionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  bentoActionSub: { fontSize: 11, color: COLORS.textMuted },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  bentoTile: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  bentoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  bentoValue: { fontSize: 22, fontWeight: '800', color: COLORS.navy, letterSpacing: -0.5 },
  bentoLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  annForm: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  annInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.text,
  },
  annMulti: { minHeight: 60, textAlignVertical: 'top' },
  annSubmitBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  annSubmitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  notifBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.info,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  notifTextCol: { flex: 1, gap: 2 },
  notifTitle: { fontSize: 13, fontWeight: '800', color: COLORS.navy },
  notifBody: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  notifHint: { fontSize: 11, fontWeight: '700', color: COLORS.info, marginTop: 2 },
  notifDismissBtn: {
    backgroundColor: COLORS.infoSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  notifDismissText: { color: COLORS.info, fontSize: 11, fontWeight: '700' },
  advisory: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.info,
    padding: 14,
    gap: 4,
  },
  advisoryHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  advisoryTitle: { flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.navy },
  advisoryBody: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18 },
  refreshErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 14,
    padding: 12,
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
    fontWeight: '800',
    color: COLORS.navy,
    marginTop: 4,
    letterSpacing: -0.2,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 42,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
    paddingRight: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  filterText: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted },
  filterTextActive: { color: '#FFFFFF' },
  filterBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.28)',
  },
  filterBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.textMuted },
  filterBadgeTextActive: { color: COLORS.gold },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
});
