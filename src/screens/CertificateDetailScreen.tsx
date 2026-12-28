import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CertificatesStackParamList } from '../types/navigation';
import { fetchCertificateById } from '../services/clinicalService';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { MedicalCertificate } from '../types/models';
import { ErrorStateView, LoadingView } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { COLORS } from '../constants/theme';
import { getCertificateBadge } from '../utils/helpers';

type Props = NativeStackScreenProps<CertificatesStackParamList, 'CertificateDetail'>;

export function CertificateDetailScreen({ route }: Props) {
  const { certId, verificationCode } = route.params;
  const user = useAuthStore((s) => s.user);
  const revokeCert = useRequestStore((s) => s.revokeCert);
  const [cert, setCert] = useState<MedicalCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCert = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCertificateById(certId);
      setCert(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load certificate.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCert();
  }, [certId]);

  if (loading) return <LoadingView message={`Loading ${verificationCode}...`} />;
  if (error || !cert) {
    return (
      <ErrorStateView
        message={error || 'Certificate not found.'}
        onRetry={() => void loadCert()}
      />
    );
  }

  const badge = getCertificateBadge(cert, { showIntegrityLabel: true });
  const isRevoked = (cert.status || '').toLowerCase() === 'revoked';
  const canRevoke =
    !isRevoked &&
    !cert.isDraft &&
    (user?.role === 'doctor' || user?.role === 'admin');

  const handleRevoke = () => {
    const run = async () => {
      const updated = await revokeCert(cert.id);
      setCert(updated);
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Revoke this medical certificate? It will no longer verify as valid.')) {
        void run();
      }
      return;
    }
    Alert.alert(
      'Revoke Certificate',
      'Revoke this medical certificate? It will no longer verify as valid.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Revoke', style: 'destructive', onPress: () => void run() },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.institution}>USTP VILLANUEVA CAMPUS</Text>
        <Text style={styles.heading}>OFFICIAL MEDICAL CERTIFICATE</Text>
        <View style={styles.center}>
          <StatusBadge label={badge.label} tone={badge.tone} />
        </View>

        {isRevoked ? (
          <View style={styles.revokedBanner} testID="revoked-banner">
            <Text style={styles.revokedBannerText}>
              This medical certificate has been revoked and is no longer valid.
            </Text>
          </View>
        ) : null}

        <DetailRow label="Verification Code" value={cert.verificationCode} />
        <DetailRow label="Student Name" value={cert.studentName} />
        <DetailRow label="Course & Year" value={cert.courseAndYear || 'N/A'} />
        <DetailRow label="Boarding House" value={cert.boardingHouse || 'N/A'} />
        <DetailRow label="Clinical Diagnosis" value={cert.diagnosis || 'Pending Doctor Validation'} />
        <DetailRow label="Medication & Care" value={cert.prescribedMedication || 'N/A'} />
        <DetailRow label="Excused Dates" value={cert.excusedDates || 'N/A'} />
        <DetailRow label="Examining Nurse" value={cert.issuerName || 'N/A'} />
        <DetailRow label="Signing Physician" value={cert.approverName || 'Pending'} />

        {canRevoke ? (
          <Pressable style={styles.revokeBtn} onPress={handleRevoke}>
            <Text style={styles.revokeBtnText}>Revoke Certificate</Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: COLORS.bg },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  institution: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, textAlign: 'center' },
  heading: { fontSize: 18, fontWeight: '800', color: COLORS.navy, textAlign: 'center' },
  center: { alignItems: 'center', marginBottom: 6 },
  revokedBanner: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 10,
    padding: 12,
  },
  revokedBannerText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  row: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, gap: 2 },
  rowLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  rowValue: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  revokeBtn: {
    backgroundColor: COLORS.dangerSoft,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  revokeBtnText: { color: COLORS.danger, fontWeight: '700', fontSize: 14 },
});
