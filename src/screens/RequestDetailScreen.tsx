import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DashboardStackParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { TimelineEntry } from '../types/models';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyStateView } from '../components/StateViews';
import { COLORS } from '../constants/theme';

type Props = NativeStackScreenProps<DashboardStackParamList, 'RequestDetail'>;

function getStatusTone(status: string): 'info' | 'success' | 'warning' | 'danger' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'completed') return 'success';
  if (s === 'pending' || s === 'awaiting_doctor_validation') return 'warning';
  if (s === 'returned_to_nurse' || s === 'cancelled') return 'danger';
  return 'info';
}

function getUrgencyTone(urgency: string): 'info' | 'warning' | 'danger' {
  const u = urgency.toLowerCase();
  if (u === 'high' || u === 'severe') return 'danger';
  if (u === 'moderate') return 'warning';
  return 'info';
}

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString()} • ${d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}: ${message}`);
    return;
  }
  Alert.alert(title, message);
}

export function RequestDetailScreen({ route, navigation }: Props) {
  const { requestId } = route.params;
  const user = useAuthStore((s) => s.user);
  const request = useRequestStore((s) => s.requests.find((r) => r.id === requestId));
  const submitting = useRequestStore((s) => s.submitting);
  const assignNurse = useRequestStore((s) => s.assignNurse);
  const submitNurseAssessment = useRequestStore((s) => s.submitNurseAssessment);
  const validateAndSign = useRequestStore((s) => s.validateAndSign);
  const returnToNurse = useRequestStore((s) => s.returnToNurse);

  // Doctor: assign nurse
  const [nurseName, setNurseName] = useState('Nurse Sarah Alcantara, RN');

  // Nurse: on-site checkup findings
  const [bloodPressure, setBloodPressure] = useState(
    request?.nurseFindings?.bloodPressure ?? '110/70'
  );
  const [measuredTemp, setMeasuredTemp] = useState(
    request?.nurseFindings?.temperature ?? String(request?.temperature ?? '38.2')
  );
  const [pulseRate, setPulseRate] = useState(request?.nurseFindings?.pulseRate ?? '88');
  const [observations, setObservations] = useState(request?.nurseFindings?.observations ?? '');

  // Doctor: validation & sign-off
  const [diagnosis, setDiagnosis] = useState('');
  const [medication, setMedication] = useState('');
  const [excusedDates, setExcusedDates] = useState('2 Days Bed Rest');
  const [returnNotes, setReturnNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (!request) {
    return (
      <EmptyStateView
        title="Request not found"
        subtitle="This checkup request could not be found in your loaded records."
        actionLabel="Back to Home"
        onAction={() => navigation.goBack()}
      />
    );
  }

  const role = user?.role;
  const statusLower = request.status.toLowerCase();

  const timelineEntries: TimelineEntry[] =
    request.timeline && request.timeline.length > 0
      ? request.timeline
      : [
          {
            status: request.status,
            timestamp: request.createdAt,
            notes: 'Request submitted via VitaCall.',
          },
        ];

  const handleAssignNurse = async () => {
    if (!nurseName.trim()) {
      setFormError('Please enter the assigned nurse name.');
      return;
    }
    setFormError(null);
    try {
      await assignNurse(request.id, nurseName.trim());
      notify('Nurse Assigned', `${nurseName.trim()} has been dispatched to this boarding house.`);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not assign nurse.');
    }
  };

  const handleSubmitNurseDraft = async () => {
    if (!observations.trim()) {
      setFormError('Please enter your on-site clinical observations.');
      return;
    }
    setFormError(null);
    try {
      const res = await submitNurseAssessment(request.id, {
        bloodPressure,
        temperature: measuredTemp,
        pulseRate,
        observations,
      });
      notify(
        'Draft Submitted',
        `On-site checkup saved and draft certificate (${res.certificate.verificationCode}) sent to Campus Physician for validation.`
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not submit nurse assessment.');
    }
  };

  const handleValidateAndSign = async () => {
    if (!diagnosis.trim() || !medication.trim()) {
      setFormError('Official diagnosis and prescribed medication are required before signing.');
      return;
    }
    setFormError(null);
    try {
      const res = await validateAndSign(request.id, {
        diagnosis,
        prescribedMedication: medication,
        excusedDates: excusedDates || 'See official slip',
      });
      notify(
        'Certificate Signed',
        `Medical certificate ${res.certificate.verificationCode} is now officially signed and QR-verifiable.`
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not validate request.');
    }
  };

  const handleReturnToNurse = async () => {
    setFormError(null);
    try {
      await returnToNurse(request.id, returnNotes);
      notify('Returned to Nurse', 'Request has been returned to the nurse for follow-up.');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not return request.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.reqId}>{request.id}</Text>
            <StatusBadge
              label={formatStatusLabel(request.status)}
              tone={getStatusTone(request.status)}
            />
          </View>

          <View style={styles.badgeRow}>
            <StatusBadge
              label={`${request.urgency} urgency`}
              tone={getUrgencyTone(request.urgency)}
            />
            <Text style={styles.dateText}>{formatDateTime(request.createdAt)}</Text>
          </View>

          <DetailRow label="Boarding Student" value={`${request.studentName} (${request.studentId})`} />
          <DetailRow
            label="Symptoms"
            value={request.symptoms.length > 0 ? request.symptoms.join(', ') : 'General health checkup'}
          />
          {request.symptomDetails ? (
            <DetailRow label="Details / Onset" value={request.symptomDetails} />
          ) : null}
          {request.temperature ? (
            <DetailRow label="Reported Temperature" value={`${request.temperature} °C`} />
          ) : null}
          <DetailRow
            label="Mobility & Companion"
            value={`${request.canWalk ? 'Can walk unassisted' : 'Needs assistance'} • ${
              request.hasCompanion ? 'Has companion' : 'Alone in boarding house'
            }`}
          />
          {request.boardingHouse ? (
            <DetailRow label="Boarding House" value={request.boardingHouse} />
          ) : null}
          {request.address ? <DetailRow label="Address" value={request.address} /> : null}
          {request.landmark ? <DetailRow label="Landmark / GPS" value={request.landmark} /> : null}
          {request.phone ? <DetailRow label="Contact Phone" value={request.phone} /> : null}
          {request.assignedTo ? (
            <DetailRow label="Assigned Nurse" value={request.assignedTo} />
          ) : null}
        </View>

        {request.nurseFindings ? (
          <View style={styles.card} testID="nurse-findings-card">
            <Text style={styles.sectionTitle}>Nurse On-Site Findings</Text>
            {request.nurseFindings.bloodPressure ? (
              <DetailRow label="Blood Pressure" value={request.nurseFindings.bloodPressure} />
            ) : null}
            {request.nurseFindings.temperature ? (
              <DetailRow label="Measured Temperature" value={`${request.nurseFindings.temperature} °C`} />
            ) : null}
            {request.nurseFindings.pulseRate ? (
              <DetailRow label="Pulse Rate" value={`${request.nurseFindings.pulseRate} bpm`} />
            ) : null}
            <DetailRow label="Clinical Observations" value={request.nurseFindings.observations} />
            <DetailRow
              label="Recorded By"
              value={`${request.nurseFindings.recordedBy} • ${formatDateTime(request.nurseFindings.recordedAt)}`}
            />
          </View>
        ) : null}

        {formError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}

        {/* DOCTOR STEP 1: Review Pending Request & Assign Nurse */}
        {role === 'doctor' && statusLower === 'pending' ? (
          <View style={styles.actionCard} testID="doctor-assign-panel">
            <Text style={styles.sectionTitle}>Doctor Triage: Assign Nurse</Text>
            <Text style={styles.helperText}>
              Assign a campus nurse to conduct the off-site boarding house checkup.
            </Text>
            <Text style={styles.inputLabel}>Assigned Nurse</Text>
            <TextInput
              style={styles.input}
              value={nurseName}
              onChangeText={setNurseName}
              placeholder="Nurse name"
            />
            <Pressable
              style={[styles.primaryBtn, submitting && styles.disabled]}
              onPress={() => void handleAssignNurse()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Assign Nurse for Dispatch</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* NURSE STEP: Record On-Site Checkup & Submit Draft Certificate */}
        {role === 'personnel' &&
        (statusLower === 'assigned' || statusLower === 'returned_to_nurse') ? (
          <View style={styles.actionCard} testID="nurse-checkup-panel">
            <Text style={styles.sectionTitle}>Record On-Site Checkup &amp; Submit Draft</Text>
            <Text style={styles.helperText}>
              Enter vital signs and observations. This creates a draft certificate for the Campus
              Physician to validate and digitally sign.
            </Text>

            <Text style={styles.inputLabel}>Blood Pressure (mmHg)</Text>
            <TextInput
              style={styles.input}
              value={bloodPressure}
              onChangeText={setBloodPressure}
              placeholder="e.g. 110/70"
            />

            <Text style={styles.inputLabel}>Measured Temperature (°C)</Text>
            <TextInput
              style={styles.input}
              value={measuredTemp}
              onChangeText={setMeasuredTemp}
              keyboardType="decimal-pad"
              placeholder="e.g. 38.2"
            />

            <Text style={styles.inputLabel}>Pulse Rate (bpm)</Text>
            <TextInput
              style={styles.input}
              value={pulseRate}
              onChangeText={setPulseRate}
              keyboardType="number-pad"
              placeholder="e.g. 88"
            />

            <Text style={styles.inputLabel}>Clinical Observations *</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={observations}
              onChangeText={setObservations}
              multiline
              numberOfLines={3}
              placeholder="Physical exam findings, hydration status, initial care given..."
            />

            <Pressable
              style={[styles.primaryBtn, submitting && styles.disabled]}
              onPress={() => void handleSubmitNurseDraft()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Submit Draft to Doctor</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* DOCTOR STEP 2: Validate Findings & Digitally Sign Official Certificate */}
        {role === 'doctor' && statusLower === 'awaiting_doctor_validation' ? (
          <View style={styles.actionCard} testID="doctor-validate-panel">
            <Text style={styles.sectionTitle}>Doctor Validation &amp; Certificate Sign-Off</Text>
            <Text style={styles.helperText}>
              Review the nurse&apos;s on-site findings, enter the official diagnosis and prescribed
              medication, and digitally sign the medical certificate.
            </Text>

            <Text style={styles.inputLabel}>Official Diagnosis *</Text>
            <TextInput
              style={styles.input}
              value={diagnosis}
              onChangeText={setDiagnosis}
              placeholder="e.g. Acute Viral Upper Respiratory Infection"
            />

            <Text style={styles.inputLabel}>Prescribed Medication &amp; Care *</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={medication}
              onChangeText={setMedication}
              multiline
              numberOfLines={2}
              placeholder="e.g. Paracetamol 500mg q6h PRN fever, Oral hydration"
            />

            <Text style={styles.inputLabel}>Excused Dates</Text>
            <TextInput
              style={styles.input}
              value={excusedDates}
              onChangeText={setExcusedDates}
              placeholder="e.g. Dec 28 – Dec 30, 2026 (3 Days)"
            />

            <Pressable
              style={[styles.successBtn, submitting && styles.disabled]}
              onPress={() => void handleValidateAndSign()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Validate &amp; Digitally Sign Certificate</Text>
              )}
            </Pressable>

            <Text style={styles.inputLabel}>Or Return to Nurse (Notes)</Text>
            <TextInput
              style={styles.input}
              value={returnNotes}
              onChangeText={setReturnNotes}
              placeholder="Optional reason for returning to nurse"
            />
            <Pressable
              style={[styles.dangerBtn, submitting && styles.disabled]}
              onPress={() => void handleReturnToNurse()}
              disabled={submitting}
            >
              <Text style={styles.dangerBtnText}>Return to Nurse</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card} testID="request-status-timeline">
          <Text style={styles.sectionTitle}>Status Timeline</Text>
          {timelineEntries.map((entry, idx) => {
            const isLast = idx === timelineEntries.length - 1;
            return (
              <View key={`${entry.status}-${entry.timestamp}-${idx}`} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View style={[styles.dot, isLast && styles.dotActive]} />
                  {!isLast ? <View style={styles.connector} /> : null}
                </View>
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineStatus}>{formatStatusLabel(entry.status)}</Text>
                  <Text style={styles.timelineMeta}>{formatDateTime(entry.timestamp)}</Text>
                  {entry.by ? <Text style={styles.timelineMeta}>By: {entry.by}</Text> : null}
                  {entry.notes ? <Text style={styles.timelineNotes}>{entry.notes}</Text> : null}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, backgroundColor: COLORS.bg, gap: 14, paddingBottom: 36 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  actionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reqId: { fontSize: 16, fontWeight: '800', color: COLORS.navy },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  dateText: { fontSize: 12, color: COLORS.textMuted },
  detailRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 2,
  },
  detailLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  detailValue: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 2 },
  helperText: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18, marginBottom: 4 },
  inputLabel: { fontSize: 12, fontWeight: '600', color: COLORS.text, marginTop: 4 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  primaryBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  successBtn: {
    backgroundColor: COLORS.success,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  dangerBtn: {
    backgroundColor: COLORS.dangerSoft,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  dangerBtnText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.65 },
  errorBox: { backgroundColor: COLORS.dangerSoft, padding: 12, borderRadius: 10 },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
  timelineRow: { flexDirection: 'row', gap: 12 },
  timelineRail: { alignItems: 'center', width: 16 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.border,
    marginTop: 5,
  },
  dotActive: { backgroundColor: COLORS.navy },
  connector: {
    width: 2,
    flex: 1,
    minHeight: 24,
    backgroundColor: COLORS.border,
    marginTop: 4,
  },
  timelineContent: { flex: 1, paddingBottom: 14, gap: 2 },
  timelineStatus: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  timelineMeta: { fontSize: 12, color: COLORS.textMuted },
  timelineNotes: { fontSize: 13, color: COLORS.navyLight, marginTop: 2 },
});
