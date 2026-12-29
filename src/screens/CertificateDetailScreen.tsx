import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CertificatesStackParamList } from '../types/navigation';
import { fetchCertificateById } from '../services/clinicalService';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { useToastStore } from '../store/toastStore';
import { useConfirmStore } from '../store/confirmStore';
import { MedicalCertificate } from '../types/models';
import { ErrorStateView, LoadingView } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { SignatureImage } from '../components/SignatureImage';
import { COLORS } from '../constants/theme';
import { getCertificateBadge } from '../utils/helpers';
import { buildCertificateQrPayload, exportCertificatePdf } from '../utils/certificatePdf';

type Props = NativeStackScreenProps<CertificatesStackParamList, 'CertificateDetail'>;

export function CertificateDetailScreen({ route }: Props) {
  const { certId, verificationCode } = route.params;
  const user = useAuthStore((s) => s.user);
  const revokeCert = useRequestStore((s) => s.revokeCert);
  const [cert, setCert] = useState<MedicalCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCert = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCertificateById(certId, user);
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
    useConfirmStore.getState().openConfirm({
      title: 'Revoke Certificate',
      message: `Revoke medical certificate ${cert.verificationCode}? It will immediately stop verifying as valid.`,
      cancelLabel: 'Keep Valid',
      confirmLabel: 'Revoke',
      tone: 'danger',
      onConfirm: async () => {
        const updated = await revokeCert(cert.id);
        setCert(updated);
        useToastStore
          .getState()
          .showPopup(
            'Certificate Revoked',
            `${cert.verificationCode} has been revoked and will no longer verify.`,
            'danger'
          );
      },
    });
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      await exportCertificatePdf(cert);
      useToastStore
        .getState()
        .showPopup('PDF Ready', `Certificate ${cert.verificationCode} PDF exported.`, 'success');
    } catch (err: unknown) {
      useToastStore
        .getState()
        .showPopup(
          'Export Failed',
          err instanceof Error ? err.message : 'Could not export certificate PDF.',
          'danger'
        );
    } finally {
      setExportingPdf(false);
    }
  };

  const qrPayload = buildCertificateQrPayload(cert.verificationCode);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.certHeader}>
          <Text style={styles.institution}>USTP VILLANUEVA CAMPUS HEALTH CENTER</Text>
          <Text style={styles.heading}>OFFICIAL MEDICAL CERTIFICATE</Text>
          <View style={styles.codePill}>
            <Text style={styles.codePillText}>{cert.verificationCode}</Text>
          </View>
        </View>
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
        {cert.recommendations ? (
          <DetailRow label="Recommendations" value={cert.recommendations} />
        ) : null}
        <DetailRow label="Excused Dates" value={cert.excusedDates || 'N/A'} />
        {cert.validUntil ? <DetailRow label="Valid Until" value={cert.validUntil} /> : null}
        <DetailRow label="Examining Nurse" value={cert.issuerName || 'N/A'} />
        <DetailRow
          label="Signing Physician"
          value={
            cert.approverName
              ? `${cert.approverName}${cert.approverLicense ? ` (${cert.approverLicense})` : ''}`
              : 'Pending'
          }
        />
        {cert.approverSignatureUri ? (
          <View style={styles.sigCard}>
            <Text style={styles.sigCardLabel}>Physician Digital Signature</Text>
            <SignatureImage uri={cert.approverSignatureUri} height={76} />
            <Text style={styles.sigCardName}>{cert.approverName}</Text>
          </View>
        ) : null}

        {cert.integrityHash ? (
          <DetailRow label="SHA-256 Integrity Seal" value={cert.integrityHash} />
        ) : null}

        {!isRevoked && !cert.isDraft ? (
          <View style={styles.qrCard} testID="certificate-qr-box">
            <QRCode
              value={qrPayload}
              size={156}
              color={COLORS.navy}
              backgroundColor="#FFFFFF"
            />
            <Text style={styles.qrCaption}>
              Scan with VitaCall QR Verifier ({cert.verificationCode})
            </Text>
          </View>
        ) : null}

        {!isRevoked && !cert.isDraft ? (
          <Pressable
            style={[styles.exportBtn, exportingPdf && styles.disabled]}
            onPress={() => void handleExportPdf()}
            disabled={exportingPdf}
            testID="download-pdf-button"
          >
            {exportingPdf ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.exportBtnText}>Download / Share Certificate PDF</Text>
            )}
          </Pressable>
        ) : null}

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
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  certHeader: {
    backgroundColor: COLORS.navy,
    marginHorizontal: -20,
    marginTop: -20,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderTopLeftRadius: 17,
    borderTopRightRadius: 17,
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  institution: { fontSize: 11, fontWeight: '700', color: '#CBD5E1', textAlign: 'center', letterSpacing: 0.6 },
  heading: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  codePill: {
    marginTop: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  codePillText: { fontSize: 13, fontWeight: '800', color: COLORS.gold, letterSpacing: 0.8 },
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
  sigCard: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    alignItems: 'center',
    gap: 4,
  },
  sigCardLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase' },
  sigCardImage: { width: '80%', height: 76 },
  sigCardName: { fontSize: 13, fontWeight: '800', color: COLORS.navy },
  qrCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    marginTop: 6,
  },
  qrCaption: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  exportBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  disabled: { opacity: 0.65 },
  exportBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  revokeBtn: {
    backgroundColor: COLORS.dangerSoft,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  revokeBtnText: { color: COLORS.danger, fontWeight: '700', fontSize: 14 },
});
