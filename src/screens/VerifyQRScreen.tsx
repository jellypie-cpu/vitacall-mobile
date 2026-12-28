import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { verifyCertificatePublic } from '../services/clinicalService';
import { VerifyCertificateResponse } from '../types/models';
import { extractVerificationCode } from '../utils/validators';
import { StatusBadge } from '../components/StatusBadge';
import { COLORS } from '../constants/theme';

export function VerifyQRScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerifyCertificateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Device API: Request camera permission ONLY when the user initiates QR scanning
  const handleStartScan = async () => {
    setError(null);
    setResult(null);
    setPermissionDenied(false);

    if (permission?.granted) {
      setScannerOpen(true);
      return;
    }

    const response = await requestPermission();
    if (response.granted) {
      setScannerOpen(true);
    } else {
      setPermissionDenied(true);
      setScannerOpen(false);
    }
  };

  const runVerification = async (rawCode: string) => {
    const clean = extractVerificationCode(rawCode);
    if (!clean) {
      setError('Please enter or scan a valid verification code.');
      return;
    }
    setCodeInput(clean);
    setVerifying(true);
    setError(null);
    setResult(null);
    try {
      const res = await verifyCertificatePublic(clean);
      if (!res.verified || !res.certificate) {
        setResult(null);
        setError(
          res.message ||
            (res.tampered
              ? 'Certificate integrity check failed. This certificate may have been tampered with.'
              : 'Certificate could not be verified. It may be invalid or revoked.')
        );
        return;
      }
      if ((res.certificate.status || '').toLowerCase() === 'revoked') {
        setResult(null);
        setError(res.message || 'This medical certificate has been revoked and is no longer valid.');
        return;
      }
      setResult(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Certificate could not be verified. It may be invalid or revoked.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleBarcodeScanned = (scan: BarcodeScanningResult) => {
    if (!scannerOpen) return;
    setScannerOpen(false);
    void runVerification(scan.data);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Instant Certificate Verification</Text>
      <Text style={styles.subtitle}>
        Scan a VitaCall QR code or enter the code manually. Public verification confirms
        authenticity without exposing private diagnosis or medication.
      </Text>

      <Pressable
        style={styles.scanBtn}
        onPress={scannerOpen ? () => setScannerOpen(false) : () => void handleStartScan()}
        testID="qr-scan-button"
      >
        <Text style={styles.scanBtnText}>
          {scannerOpen ? 'Close Camera Scanner' : 'Scan Certificate QR Code'}
        </Text>
      </Pressable>

      {permissionDenied ? (
        <View style={styles.warningBox} testID="camera-denied-box">
          <Text style={styles.warningTitle}>Camera Permission Denied</Text>
          <Text style={styles.warningText}>
            Camera access is needed to scan QR codes. You can enable it in your device Settings
            or type the verification code manually below.
          </Text>
          <Pressable style={styles.settingsBtn} onPress={() => void Linking.openSettings()}>
            <Text style={styles.settingsBtnText}>Open Device Settings</Text>
          </Pressable>
        </View>
      ) : null}

      {scannerOpen ? (
        <View style={styles.cameraFrame}>
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarcodeScanned}
          />
          <Text style={styles.cameraHint}>Point camera at the QR code on the certificate</Text>
        </View>
      ) : null}

      <View style={styles.manualCard}>
        <Text style={styles.label}>Or Enter Verification Code</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. USTP-VC-98421"
          autoCapitalize="characters"
          value={codeInput}
          onChangeText={setCodeInput}
        />
        <Pressable
          style={[styles.verifyBtn, verifying && styles.disabled]}
          onPress={() => void runVerification(codeInput)}
          disabled={verifying}
        >
          {verifying ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.verifyBtnText}>Verify Certificate</Text>
          )}
        </Pressable>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>Verification Failed</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {result?.verified && result.certificate ? (
        <View style={styles.successCard}>
          <StatusBadge label="AUTHENTIC • HMAC-SHA256 VERIFIED" tone="success" />
          <Text style={styles.certName}>{result.certificate.studentName}</Text>
          <Text style={styles.certMeta}>Code: {result.certificate.verificationCode}</Text>
          <Text style={styles.certMeta}>
            Excused Dates: {result.certificate.excusedDates || 'See official slip'}
          </Text>
          <Text style={styles.certMeta}>
            Signed by: {result.certificate.approverName || 'USTP Campus Physician'}
          </Text>
          <Text style={styles.privacyNote}>
            Diagnosis and prescribed medication are hidden in public verification to comply with
            the Data Privacy Act (RA 10173).
          </Text>
        </View>
      ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, backgroundColor: COLORS.bg, gap: 14, paddingBottom: 36 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.navy },
  subtitle: { fontSize: 13, color: COLORS.textMuted, lineHeight: 19 },
  scanBtn: {
    backgroundColor: COLORS.gold,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  scanBtnText: { color: COLORS.navy, fontWeight: '800', fontSize: 15 },
  warningBox: {
    backgroundColor: COLORS.warningSoft,
    padding: 14,
    borderRadius: 12,
    gap: 8,
  },
  warningTitle: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  warningText: { fontSize: 13, color: COLORS.navyLight },
  settingsBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  settingsBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  cameraFrame: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.navy,
    backgroundColor: '#000000',
  },
  camera: { height: 260, width: '100%' },
  cameraHint: {
    color: '#FFFFFF',
    textAlign: 'center',
    paddingVertical: 8,
    fontSize: 12,
    backgroundColor: COLORS.navy,
  },
  manualCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  verifyBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  disabled: { opacity: 0.65 },
  verifyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  errorBox: { backgroundColor: COLORS.dangerSoft, padding: 14, borderRadius: 12, gap: 4 },
  errorTitle: { fontSize: 14, fontWeight: '700', color: COLORS.danger },
  errorText: { fontSize: 13, color: COLORS.danger },
  successCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: COLORS.success,
    gap: 6,
  },
  certName: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  certMeta: { fontSize: 13, color: COLORS.text },
  privacyNote: { fontSize: 11, color: COLORS.textMuted, marginTop: 6, fontStyle: 'italic' },
});
