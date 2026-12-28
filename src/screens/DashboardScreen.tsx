import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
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
  const loading = useRequestStore((s) => s.loading);
  const submitting = useRequestStore((s) => s.submitting);
  const error = useRequestStore((s) => s.error);
  const cacheHitCount = useRequestStore((s) => s.cacheHitCount);
  const lastFetchDurationMs = useRequestStore((s) => s.lastFetchDurationMs);
  const fetchDashboardData = useRequestStore((s) => s.fetchDashboardData);
  const postAnnouncement = useRequestStore((s) => s.postAnnouncement);

  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  useEffect(() => {
    void fetchDashboardData(false);
  }, [fetchDashboardData]);

  const handlePostAnnouncement = async () => {
    if (!annTitle.trim() || !annMessage.trim()) return;
    await postAnnouncement(annTitle, annMessage);
    setAnnTitle('');
    setAnnMessage('');
    setShowAnnouncementForm(false);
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
  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const awaitingCount = requests.filter((r) => r.status === 'awaiting_doctor_validation').length;
  const assignedCount = requests.filter(
    (r) => r.status === 'assigned' || r.status === 'returned_to_nurse'
  ).length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

  const sectionLabel =
    role === 'doctor'
      ? `Doctor Triage & Validation Queue (${requests.length})`
      : role === 'personnel'
      ? `Nurse Dispatch Queue (${requests.length})`
      : role === 'admin'
      ? `All Campus Checkup Requests (${requests.length})`
      : `Checkup Requests (${requests.length})`;

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.welcome}>Welcome, {user?.name ?? 'Boarding Student'}</Text>
        <Text style={styles.meta}>
          {user?.boardingHouse || 'USTP Villanueva Campus'} • Role: {role.toUpperCase()}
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
                ? `Pending: ${pendingCount} • To Sign: ${awaitingCount}`
                : `Assigned / Follow-up: ${assignedCount}`}
            </Text>
          )}
          <Text style={styles.perfTag}>
            {lastFetchDurationMs !== null ? `${lastFetchDurationMs}ms` : ''} • Cache hits:{' '}
            {cacheHitCount}
          </Text>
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

      <FlatList
        data={requests}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={requests.length === 0 ? styles.emptyContainer : styles.list}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={COLORS.navy} />
        }
        ListEmptyComponent={
          <EmptyStateView
            title="No checkup requests yet"
            subtitle="Feeling unwell in your boarding house? Submit an off-site checkup request anytime."
            actionLabel="Request Checkup Now"
            onAction={() => navigation.navigate('RequestCheckup')}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 16 },
  hero: {
    backgroundColor: COLORS.navy,
    borderRadius: 16,
    padding: 18,
    gap: 6,
    marginBottom: 14,
  },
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
    marginBottom: 10,
  },
  list: { paddingBottom: 24 },
  emptyContainer: { flexGrow: 1 },
});
