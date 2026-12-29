import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { useToastStore } from '../store/toastStore';
import { useConfirmStore } from '../store/confirmStore';
import { UrgencyLevel } from '../types/models';
import { validateCheckupInput } from '../utils/validators';
import { mergeGpsIntoLandmark } from '../utils/helpers';
import { COLORS } from '../constants/theme';

type Props = BottomTabScreenProps<MainTabParamList, 'RequestCheckup'>;

const SYMPTOM_OPTIONS = [
  'High Fever',
  'Severe Cough',
  'Chills / Body Aches',
  'Diarrhea / Vomiting',
  'Severe Dizziness',
  'Sore Throat',
  'Severe Headache',
  'Skin Rashes',
];

const URGENCY_COLORS: Record<UrgencyLevel, { activeBg: string; softBg: string; border: string; fg: string }> = {
  mild: {
    activeBg: COLORS.info,
    softBg: COLORS.infoSoft,
    border: COLORS.info,
    fg: COLORS.info,
  },
  moderate: {
    activeBg: COLORS.warning,
    softBg: COLORS.warningSoft,
    border: COLORS.warning,
    fg: COLORS.warning,
  },
  high: {
    activeBg: COLORS.danger,
    softBg: COLORS.dangerSoft,
    border: COLORS.danger,
    fg: COLORS.danger,
  },
};

export function RequestCheckupScreen({ navigation }: Props) {
  const user = useAuthStore((s) => s.user);
  const submitCor = useAuthStore((s) => s.submitCor);
  const corSubmitting = useAuthStore((s) => s.isSubmitting);
  const requests = useRequestStore((s) => s.requests);
  const submitCheckup = useRequestStore((s) => s.submitCheckup);
  const submitting = useRequestStore((s) => s.submitting);

  const [corFile, setCorFile] = useState<{ fileName: string; fileUri: string } | null>(
    user?.corFileName && user?.corFileUri
      ? { fileName: user.corFileName, fileUri: user.corFileUri }
      : null
  );
  const [corError, setCorError] = useState<string | null>(null);

  const isUnverifiedStudent =
    user?.role === 'requester' &&
    user.verificationStatus !== undefined &&
    user.verificationStatus !== 'verified';

  const activeRequest = requests.find(
    (r) =>
      (!user || r.userId === user.id) &&
      r.status.toLowerCase() !== 'completed' &&
      r.status.toLowerCase() !== 'cancelled'
  );

  const [urgency, setUrgency] = useState<UrgencyLevel>('moderate');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [symptomDetails, setSymptomDetails] = useState('');
  const [temperature, setTemperature] = useState('');
  const [canWalk, setCanWalk] = useState(false);
  const [hasCompanion, setHasCompanion] = useState(false);
  const [boardingHouse, setBoardingHouse] = useState(user?.boardingHouse ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [landmark, setLandmark] = useState(user?.landmark ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);

  const toggleSymptom = (symptom: string) => {
    setSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  };

  // Device API: Request GPS permission at the moment of use, with denial handled cleanly
  const handleDetectLocation = async () => {
    setLocating(true);
    setLocationDenied(false);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationDenied(true);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const places = await Location.reverseGeocodeAsync(pos.coords);
      if (places.length > 0) {
        const p = places[0];
        const formatted = [p.street, p.district, p.city, p.region].filter(Boolean).join(', ');
        if (formatted) setAddress(formatted);
      }
      setLandmark((prev) =>
        mergeGpsIntoLandmark(prev, pos.coords.latitude, pos.coords.longitude)
      );
    } catch {
      setError('Could not detect GPS location. You can enter your boarding house address manually.');
    } finally {
      setLocating(false);
    }
  };

  const performSubmit = async () => {
    setError(null);
    try {
      await submitCheckup({
        urgency,
        symptoms,
        symptomDetails: symptomDetails.trim(),
        temperature: temperature.trim(),
        canWalk,
        hasCompanion,
        preferredTime: 'As soon as possible',
        boardingHouse: boardingHouse.trim(),
        address: address.trim(),
        landmark: landmark.trim(),
        phone: phone.trim(),
      });
      setSymptoms([]);
      setSymptomDetails('');
      setTemperature('');
      useToastStore
        .getState()
        .showPopup(
          'Request Submitted',
          'Your off-site checkup request is now in the Doctor triage queue.',
          'success'
        );
      navigation.navigate('Dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const handleSubmit = async () => {
    const check = validateCheckupInput({ symptoms, boardingHouse, address });
    if (!check.valid) {
      setError(check.error ?? 'Please complete all required fields.');
      return;
    }

    if (activeRequest) {
      const statusLabel = activeRequest.status.replace(/_/g, ' ');
      useConfirmStore.getState().openConfirm({
        title: 'Pending Request Reminder',
        message: `You already have an active checkup request (${activeRequest.id} • ${statusLabel}). Are you sure you want to submit another request?`,
        cancelLabel: 'View Existing',
        confirmLabel: 'Submit Anyway',
        tone: 'warning',
        onCancel: () =>
          navigation.navigate('Dashboard', {
            screen: 'RequestDetail',
            params: { requestId: activeRequest.id },
          }),
        onConfirm: () => void performSubmit(),
      });
      return;
    }

    useConfirmStore.getState().openConfirm({
      title: 'Submit Checkup Request',
      message: `Send an off-site health checkup request (${urgency.toUpperCase()} urgency) to the USTP Campus Health Center?`,
      cancelLabel: 'Review',
      confirmLabel: 'Submit Request',
      tone: 'primary',
      onConfirm: () => void performSubmit(),
    });
  };

  const handlePickCorPdf = async () => {
    setCorError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }
      const asset = result.assets[0];
      const name = asset.name || 'COR.pdf';
      if (!name.toLowerCase().endsWith('.pdf')) {
        setCorError('Please select a valid PDF file (.pdf).');
        return;
      }
      setCorFile({ fileName: name, fileUri: asset.uri });
    } catch {
      setCorError('Unable to open file picker. Please try again.');
    }
  };

  const handleSubmitCor = async () => {
    if (!corFile) {
      setCorError('Please upload your Certificate of Registration (COR) PDF file first.');
      return;
    }
    setCorError(null);
    try {
      await submitCor(corFile);
      useToastStore
        .getState()
        .showPopup(
          'COR PDF Submitted',
          `${corFile.fileName} was sent to the Clinic Director for verification.`,
          'info'
        );
    } catch (err: unknown) {
      setCorError(err instanceof Error ? err.message : 'Could not submit COR PDF.');
    }
  };

  if (isUnverifiedStudent) {
    const isPending = user?.verificationStatus === 'pending';
    const isRejected = user?.verificationStatus === 'rejected';
    return (
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.corCard} testID="cor-verification-gate">
          <View style={styles.corIconBadge}>
            <Ionicons
              name={isPending ? 'hourglass-outline' : 'document-attach-outline'}
              size={28}
              color={isPending ? COLORS.warning : COLORS.navy}
            />
          </View>
          <Text style={styles.corTitle}>
            {isPending
              ? 'COR Verification Pending'
              : isRejected
              ? 'COR Verification Rejected'
              : 'Upload Certificate of Registration (PDF)'}
          </Text>
          <Text style={styles.corSubtitle}>
            {isPending
              ? `Your COR PDF (${user?.corFileName || 'submitted.pdf'}) is waiting for approval by the Clinic Director (Admin). You can request a checkup once verified.`
              : isRejected && user?.corRejectionReason
              ? `Rejection reason: ${user.corRejectionReason}. Please upload a valid COR PDF file to re-apply.`
              : 'New boarding students must upload their official USTP Certificate of Registration (COR) as a PDF file for Admin validation before requesting an off-site checkup.'}
          </Text>

          {corError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{corError}</Text>
            </View>
          ) : null}

          {!isPending ? (
            <>
              <Pressable
                style={styles.uploadDropzone}
                onPress={() => void handlePickCorPdf()}
                testID="pick-cor-pdf-button"
              >
                <Ionicons name="cloud-upload-outline" size={26} color={COLORS.info} />
                <Text style={styles.uploadTitle}>
                  {corFile ? corFile.fileName : 'Tap to Choose COR PDF File'}
                </Text>
                <Text style={styles.uploadHint}>
                  {corFile ? 'Tap to replace PDF file' : 'PDF format only (.pdf)'}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.submitBtn, (!corFile || corSubmitting) && styles.disabled]}
                onPress={() => void handleSubmitCor()}
                disabled={!corFile || corSubmitting}
                testID="submit-cor-button"
              >
                {corSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitText}>Submit COR PDF for Admin Approval</Text>
                )}
              </Pressable>
            </>
          ) : null}
        </View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Request Off-Site Health Checkup</Text>
        <Text style={styles.subtitle}>
          USTP Villanueva Health Personnel will visit your boarding house.
        </Text>

        {activeRequest ? (
          <View style={styles.pendingReminder} testID="pending-request-reminder">
            <View style={styles.reminderHeader}>
              <Ionicons name="time-outline" size={18} color={COLORS.warning} />
              <Text style={styles.reminderTitle}>Active Checkup Request Pending</Text>
            </View>
            <Text style={styles.reminderBody}>
              You currently have an ongoing request ({activeRequest.id} •{' '}
              {activeRequest.status.replace(/_/g, ' ')}). You can track its live status or submit a
              new one only if your condition changed.
            </Text>
            <Pressable
              style={({ pressed }) => [styles.reminderBtn, pressed && styles.pressed]}
              onPress={() =>
                navigation.navigate('Dashboard', {
                  screen: 'RequestDetail',
                  params: { requestId: activeRequest.id },
                })
              }
            >
              <Text style={styles.reminderBtnText}>Track {activeRequest.id}</Text>
            </Pressable>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Urgency Level</Text>
        <View style={styles.row}>
          {(['mild', 'moderate', 'high'] as const).map((level) => {
            const palette = URGENCY_COLORS[level];
            const active = urgency === level;
            return (
              <Pressable
                key={level}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? palette.activeBg : palette.softBg,
                    borderColor: palette.border,
                  },
                ]}
                onPress={() => setUrgency(level)}
                testID={`urgency-${level}`}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? '#FFFFFF' : palette.fg },
                  ]}
                >
                  {level.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Select Primary Symptoms *</Text>
        <View style={styles.wrap}>
          {SYMPTOM_OPTIONS.map((sym) => {
            const active = symptoms.includes(sym);
            return (
              <Pressable
                key={sym}
                style={[styles.symChip, active && styles.chipActive]}
                onPress={() => toggleSymptom(sym)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{sym}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Estimated Temperature (°C)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 38.4"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="decimal-pad"
          value={temperature}
          onChangeText={setTemperature}
        />

        <Text style={styles.label}>Symptom Details &amp; Onset</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Describe how you feel and when symptoms started..."
          placeholderTextColor={COLORS.textMuted}
          multiline
          numberOfLines={3}
          value={symptomDetails}
          onChangeText={setSymptomDetails}
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Can walk unassisted?</Text>
          <Switch value={canWalk} onValueChange={setCanWalk} />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Someone with you in boarding house?</Text>
          <Switch value={hasCompanion} onValueChange={setHasCompanion} />
        </View>

        <View style={styles.locationHeader}>
          <Text style={styles.label}>Boarding House Location *</Text>
          <Pressable style={styles.gpsBtn} onPress={handleDetectLocation} disabled={locating}>
            <Text style={styles.gpsBtnText}>
              {locating ? 'Detecting...' : 'Use Current GPS'}
            </Text>
          </Pressable>
        </View>

        {locationDenied ? (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              Location permission was denied. You can still type your address manually or enable
              location access in Settings.
            </Text>
            <Pressable onPress={() => void Linking.openSettings()}>
              <Text style={styles.settingsLink}>Open Device Settings</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.fieldLabel}>Boarding House Name &amp; Room # *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Sunrise Boarding House, Room 4"
          placeholderTextColor={COLORS.textMuted}
          value={boardingHouse}
          onChangeText={setBoardingHouse}
        />

        <Text style={styles.fieldLabel}>Complete Address (Villanueva) *</Text>
        <TextInput
          style={styles.input}
          placeholder="Purok / Street, Barangay, Villanueva"
          placeholderTextColor={COLORS.textMuted}
          value={address}
          onChangeText={setAddress}
        />

        <Text style={styles.fieldLabel}>Landmark / Gate Directions</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Blue gate beside sari-sari store"
          placeholderTextColor={COLORS.textMuted}
          value={landmark}
          onChangeText={setLandmark}
        />

        <Text style={styles.fieldLabel}>Contact Phone</Text>
        <TextInput
          style={styles.input}
          placeholder="+63 9XX XXX XXXX"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />

        <Pressable
          style={({ pressed }) => [
            styles.submitBtn,
            submitting && styles.disabled,
            pressed && styles.pressed,
          ]}
          onPress={() => void handleSubmit()}
          disabled={submitting}
          testID="submit-checkup-button"
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Submit Checkup Request</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, backgroundColor: COLORS.bg, gap: 8, paddingBottom: 40 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.navy },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted, marginTop: 4 },
  row: { flexDirection: 'row', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  symChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  chipTextActive: { color: '#FFFFFF' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
  },
  multiline: { minHeight: 74, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  switchLabel: { fontSize: 13, color: COLORS.text },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  gpsBtn: {
    backgroundColor: COLORS.infoSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  gpsBtnText: { color: COLORS.info, fontWeight: '700', fontSize: 12 },
  warningBox: {
    backgroundColor: COLORS.warningSoft,
    padding: 12,
    borderRadius: 10,
    gap: 6,
  },
  warningText: { fontSize: 12, color: COLORS.navy },
  settingsLink: { color: COLORS.info, fontWeight: '700', fontSize: 12 },
  errorBox: { backgroundColor: COLORS.dangerSoft, padding: 12, borderRadius: 10 },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
  submitBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  disabled: { opacity: 0.65 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.985 }] },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  pendingReminder: {
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 14,
    padding: 14,
    gap: 8,
    marginBottom: 4,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reminderTitle: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  reminderBody: { fontSize: 12, color: COLORS.navyLight, lineHeight: 18 },
  reminderBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.navy,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  reminderBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  corCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    marginTop: 12,
  },
  corIconBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 4,
  },
  corTitle: { fontSize: 18, fontWeight: '800', color: COLORS.navy, textAlign: 'center' },
  corSubtitle: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', lineHeight: 19 },
  uploadDropzone: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.info,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  uploadTitle: { fontSize: 14, fontWeight: '700', color: COLORS.navy, textAlign: 'center' },
  uploadHint: { fontSize: 11, color: COLORS.textMuted },
});
