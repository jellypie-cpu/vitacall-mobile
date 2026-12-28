import { useCallback, useEffect } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { CheckupRequest } from '../types/models';
import { RequestCard } from '../components/RequestCard';
import { EmptyStateView, ErrorStateView, LoadingView } from '../components/StateViews';
import { COLORS } from '../constants/theme';

type Props = BottomTabScreenProps<MainTabParamList, 'Dashboard'>;

export function DashboardScreen({ navigation }: Props) {
  const user = useAuthStore((s) => s.user);
  const requests = useRequestStore((s) => s.requests);
  const announcements = useRequestStore((s) => s.announcements);
  const loading = useRequestStore((s) => s.loading);
  const error = useRequestStore((s) => s.error);
  const cacheHitCount = useRequestStore((s) => s.cacheHitCount);
  const lastFetchDurationMs = useRequestStore((s) => s.lastFetchDurationMs);
  const fetchDashboardData = useRequestStore((s) => s.fetchDashboardData);

  useEffect(() => {
    void fetchDashboardData(false);
  }, [fetchDashboardData]);

  const handleRefresh = useCallback(() => {
    void fetchDashboardData(true);
  }, [fetchDashboardData]);

  const renderItem = useCallback(
    ({ item }: { item: CheckupRequest }) => <RequestCard item={item} />,
    []
  );

  const keyExtractor = useCallback((item: CheckupRequest) => item.id, []);

  if (loading && requests.length === 0) {
    return <LoadingView message="Loading your VitaCall health portal..." />;
  }

  if (error && requests.length === 0) {
    return <ErrorStateView message={error} onRetry={handleRefresh} />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.welcome}>Welcome, {user?.name ?? 'Boarding Student'}</Text>
        <Text style={styles.meta}>
          {user?.boardingHouse || 'USTP Villanueva Campus'} • Role: {user?.role?.toUpperCase()}
        </Text>
        <View style={styles.heroRow}>
          <Pressable
            style={styles.ctaBtn}
            onPress={() => navigation.navigate('RequestCheckup')}
          >
            <Text style={styles.ctaText}>+ Request Checkup</Text>
          </Pressable>
          <Text style={styles.perfTag}>
            {lastFetchDurationMs !== null ? `${lastFetchDurationMs}ms` : ''} • Cache hits:{' '}
            {cacheHitCount}
          </Text>
        </View>
      </View>

      {announcements.length > 0 ? (
        <View style={styles.advisory}>
          <Text style={styles.advisoryTitle}>{announcements[0].title}</Text>
          <Text style={styles.advisoryBody} numberOfLines={2}>
            {announcements[0].message}
          </Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Checkup Requests ({requests.length})</Text>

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
  perfTag: { color: '#94A3B8', fontSize: 11 },
  advisory: {
    backgroundColor: COLORS.infoSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 3,
  },
  advisoryTitle: { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  advisoryBody: { fontSize: 12, color: COLORS.navyLight },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  list: { paddingBottom: 24 },
  emptyContainer: { flexGrow: 1 },
});
