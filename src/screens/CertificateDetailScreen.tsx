import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CertificatesStackParamList } from '../types/navigation';
import { fetchCertificateById } from '../services/clinicalService';
import { MedicalCertificate } from '../types/models';
import { ErrorStateView, LoadingView } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { COLORS } from '../constants/theme';

type Props = NativeStackScreenProps<CertificatesStackParamList, 'CertificateDetail'>;

export function CertificateDetailScreen({ route }: Props) {
  const { certId, verificationCode } = route.params;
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

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.institution}>USTP VILLANUEVA CAMPUS</Text>
        <Text style={styles.heading}>OFFICIAL MEDICAL CERTIFICATE</Text>
        <View style={styles.center}>
          <StatusBadge
            label={cert.integrityVerified ? 'HMAC-SHA256 VERIFIED' : cert.status}
            tone={cert.status === 'revoked' ? 'danger' : 'success'}
          />
        </View>

        <DetailRow label="Verification Code" value={cert.verificationCode} />
        <DetailRow label="Student Name" value={cert.studentName} />
        <DetailRow label="Course & Year" value={cert.courseAndYear || 'N/A'} />
        <DetailRow label="Boarding House" value={cert.boardingHouse || 'N/A'} />
        <DetailRow label="Clinical Diagnosis" value={cert.diagnosis || 'Pending Doctor Validation'} />
        <DetailRow label="Medication & Care" value={cert.prescribedMedication || 'N/A'} />
        <DetailRow label="Excused Dates" value={cert.excusedDates || 'N/A'} />
        <DetailRow label="Examining Nurse" value={cert.issuerName || 'N/A'} />
        <DetailRow label="Signing Physician" value={cert.approverName || 'Pending'} />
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
  row: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, gap: 2 },
  rowLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  rowValue: { fontSize: 14, fontWeight: '700', color: COLORS.text },
});
