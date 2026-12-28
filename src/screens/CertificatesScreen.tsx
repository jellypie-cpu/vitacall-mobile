import { useCallback, useEffect } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CertificatesStackParamList } from '../types/navigation';
import { useRequestStore } from '../store/requestStore';
import { MedicalCertificate } from '../types/models';
import { CertificateCard } from '../components/CertificateCard';
import { EmptyStateView, ErrorStateView, LoadingView } from '../components/StateViews';
import { COLORS } from '../constants/theme';

type Props = NativeStackScreenProps<CertificatesStackParamList, 'CertificatesList'>;

export function CertificatesScreen({ navigation }: Props) {
  const certificates = useRequestStore((s) => s.certificates);
  const loading = useRequestStore((s) => s.loading);
  const error = useRequestStore((s) => s.error);
  const fetchDashboardData = useRequestStore((s) => s.fetchDashboardData);

  useEffect(() => {
    void fetchDashboardData(false);
  }, [fetchDashboardData]);

  const handleRefresh = useCallback(() => {
    void fetchDashboardData(true);
  }, [fetchDashboardData]);

  const handleOpen = useCallback(
    (cert: MedicalCertificate) => {
      navigation.navigate('CertificateDetail', {
        certId: cert.id,
        verificationCode: cert.verificationCode,
      });
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }: { item: MedicalCertificate }) => (
      <CertificateCard item={item} onPress={handleOpen} />
    ),
    [handleOpen]
  );

  const keyExtractor = useCallback((item: MedicalCertificate) => item.id, []);

  if (loading && certificates.length === 0) {
    return <LoadingView message="Loading medical certificates..." />;
  }

  if (error && certificates.length === 0) {
    return <ErrorStateView message={error} onRetry={handleRefresh} />;
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={certificates}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={certificates.length === 0 ? styles.empty : styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={COLORS.navy} />
        }
        ListEmptyComponent={
          <EmptyStateView
            title="No Issued Certificates Yet"
            subtitle="Signed USTP Medical Certificates appear here once validated and digitally signed by the Campus Doctor."
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 16 },
  list: { paddingBottom: 24 },
  empty: { flexGrow: 1 },
});
