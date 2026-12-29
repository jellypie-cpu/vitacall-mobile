import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DashboardStackParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { PopupTone, useToastStore } from '../store/toastStore';
import { useConfirmStore } from '../store/confirmStore';
import { TimelineEntry, User } from '../types/models';
import { fetchNurseAccounts } from '../services/clinicalService';
import { StatusBadge } from '../components/StatusBadge';
import { SignatureImage } from '../components/SignatureImage';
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

function notify(title: string, message: string, tone: PopupTone = 'success') {
  useToastStore.getState().showPopup(title, message, tone);
}

const WORKFLOW_STEPS = [
  { key: 'pending', label: 'Pending' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'en_route', label: 'En Route' },
  { key: 'in_progress', label: 'Checkup' },
  { key: 'awaiting_doctor_validation', label: 'Review' },
  { key: 'completed', label: 'Signed' },
] as const;

function getStepIndex(status: string): number {
  const s = status.toLowerCase();
  if (s === 'returned_to_nurse') return 3;
  const idx = WORKFLOW_STEPS.findIndex((st) => st.key === s);
  return idx >= 0 ? idx : 0;
}

export function RequestDetailScreen({ route, navigation }: Props) {
  const { requestId } = route.params;
  const user = useAuthStore((s) => s.user);
  const request = useRequestStore((s) => s.requests.find((r) => r.id === requestId));
  const submitting = useRequestStore((s) => s.submitting);
  const assignNurse = useRequestStore((s) => s.assignNurse);
  const cancelRequest = useRequestStore((s) => s.cancelRequest);
  const setVisitStatus = useRequestStore((s) => s.setVisitStatus);
  const submitNurseAssessment = useRequestStore((s) => s.submitNurseAssessment);
  const validateAndSign = useRequestStore((s) => s.validateAndSign);
  const returnToNurse = useRequestStore((s) => s.returnToNurse);

  // Doctor: assign nurse from nurse accounts dropdown
  const [nurses, setNurses] = useState<User[]>([]);
  const [selectedNurseId, setSelectedNurseId] = useState<string>('');
  const [nurseDropdownOpen, setNurseDropdownOpen] = useState(false);

  useEffect(() => {
    if (user?.role === 'doctor') {
      void fetchNurseAccounts().then((list) => {
        setNurses(list);
        const firstAvailable = list.find((n) => (n.availabilityStatus ?? 'available') === 'available');
        if (firstAvailable) {
          setSelectedNurseId((prev) => prev || firstAvailable.id);
        } else if (list.length > 0) {
          setSelectedNurseId((prev) => prev || list[0].id);
        }
      });
    }
  }, [user?.role]);

  // Nurse: on-site checkup findings
  const [bloodPressure, setBloodPressure] = useState(
    request?.nurseFindings?.bloodPressure ?? '110/70'
  );
  const [measuredTemp, setMeasuredTemp] = useState(
    request?.nurseFindings?.temperature ?? String(request?.temperature ?? '38.2')
  );
  const [pulseRate, setPulseRate] = useState(request?.nurseFindings?.pulseRate ?? '88');
  const [observations, setObservations] = useState(request?.nurseFindings?.observations ?? '');
  const [nurseNotes, setNurseNotes] = useState(request?.nurseFindings?.notes ?? '');

  // Doctor: validation & sign-off
  const [diagnosis, setDiagnosis] = useState('');
  const [medication, setMedication] = useState('');
  const [recommendations, setRecommendations] = useState('Adequate rest and oral hydration');
  const [excusedDates, setExcusedDates] = useState('Dec 28 – Dec 30, 2026 (3 Days)');
  const [validUntil, setValidUntil] = useState('Jan 04, 2027');
  const [returnNotes, setReturnNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');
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

  const handleAssignNurse = () => {
    const selectedNurse = nurses.find((n) => n.id === selectedNurseId);
    if (!selectedNurse) {
      setFormError('Please select an available nurse from the dropdown.');
      return;
    }
    if (selectedNurse.availabilityStatus === 'day_off') {
      setFormError(`${selectedNurse.name} is currently on Day Off. Please pick another nurse.`);
      return;
    }
    setFormError(null);
    useConfirmStore.getState().openConfirm({
      title: 'Assign Nurse',
      message: `Assign ${selectedNurse.name} to visit ${request.studentName} for checkup ${request.id}?`,
      cancelLabel: 'Cancel',
      confirmLabel: 'Assign Nurse',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await assignNurse(request.id, { id: selectedNurse.id, name: selectedNurse.name });
          notify('Nurse Assigned', `${selectedNurse.name} has been dispatched to this boarding house.`);
        } catch (err: unknown) {
          setFormError(err instanceof Error ? err.message : 'Could not assign nurse.');
        }
      },
    });
  };

  const handleVisitStatus = async (nextStatus: 'en_route' | 'in_progress') => {
    setFormError(null);
    try {
      await setVisitStatus(request.id, nextStatus);
      notify(
        nextStatus === 'en_route' ? 'En Route' : 'Checkup In Progress',
        nextStatus === 'en_route'
          ? 'Status updated to En Route to boarding house.'
          : 'You are now In Progress. Record vitals and observations below.'
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not update visit status.');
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
        notes: nurseNotes,
      });
      notify(
        'Draft Certificate Created',
        `Draft (${res.certificate.verificationCode}) sent to Campus Physician for validation. Student is not notified yet.`
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not submit nurse assessment.');
    }
  };

  const handleValidateAndSign = () => {
    if (!diagnosis.trim() || !medication.trim()) {
      setFormError('Official diagnosis and prescribed medication are required before signing.');
      return;
    }
    setFormError(null);
    useConfirmStore.getState().openConfirm({
      title: 'Sign & Seal Certificate',
      message: `Apply your digital signature (${user?.name}) and issue the official medical certificate to ${request.studentName}?`,
      cancelLabel: 'Review',
      confirmLabel: 'Sign & Send',
      tone: 'success',
      onConfirm: async () => {
        try {
          const res = await validateAndSign(request.id, {
            diagnosis,
            prescribedMedication: medication,
            recommendations,
            excusedDates: excusedDates || 'See official slip',
            validUntil,
          });
          notify(
            'Signed & Sealed',
            `Certificate ${res.certificate.verificationCode} sealed with SHA-256 hash. Student has been notified.`
          );
        } catch (err: unknown) {
          setFormError(err instanceof Error ? err.message : 'Could not validate request.');
        }
      },
    });
  };

  const handleReturnToNurse = () => {
    setFormError(null);
    useConfirmStore.getState().openConfirm({
      title: 'Return Draft to Nurse',
      message: 'Return this draft to the examining nurse with your correction note?',
      cancelLabel: 'Cancel',
      confirmLabel: 'Return Draft',
      tone: 'warning',
      onConfirm: async () => {
        try {
          await returnToNurse(request.id, returnNotes);
          notify('Returned to Nurse', 'Request has been returned to the nurse for follow-up.', 'warning');
        } catch (err: unknown) {
          setFormError(err instanceof Error ? err.message : 'Could not return request.');
        }
      },
    });
  };

  const canCancel =
    (role === 'requester' || role === 'admin') &&
    (statusLower === 'pending' || statusLower === 'assigned' || statusLower === 'en_route');

  const handleCancelRequest = () => {
    useConfirmStore.getState().openConfirm({
      title: 'Cancel Checkup Request',
      message: `Are you sure you want to cancel ${request.id}? This action cannot be undone.`,
      cancelLabel: 'Keep Request',
      confirmLabel: 'Yes, Cancel',
      tone: 'danger',
      onConfirm: async () => {
        setFormError(null);
        try {
          await cancelRequest(request.id, cancelReason);
          setCancelReason('');
          notify('Request Cancelled', `Checkup request ${request.id} has been cancelled.`, 'warning');
        } catch (err: unknown) {
          setFormError(err instanceof Error ? err.message : 'Could not cancel request.');
        }
      },
    });
  };

  const currentStepIdx = getStepIndex(request.status);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {statusLower === 'cancelled' ? (
          <View style={styles.errorBox} testID="cancelled-banner">
            <Text style={styles.errorText}>
              This checkup request was cancelled and is no longer active.
            </Text>
          </View>
        ) : (
          <View style={styles.stepperCard}>
            <Text style={styles.stepperTitle}>Clinical Progress</Text>
            <View style={styles.stepperRow}>
              {WORKFLOW_STEPS.map((st, idx) => {
                const done = idx < currentStepIdx || statusLower === 'completed';
                const active = idx === currentStepIdx && statusLower !== 'completed';
                return (
                  <View key={st.key} style={styles.stepItem}>
                    <View
                      style={[
                        styles.stepDot,
                        done && styles.stepDotDone,
                        active && styles.stepDotActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stepNum,
                          (done || active) && styles.stepNumLight,
                        ]}
                      >
                        {done ? '✓' : idx + 1}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        active && styles.stepLabelActive,
                        done && styles.stepLabelDone,
                      ]}
                      numberOfLines={1}
                    >
                      {st.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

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
            {request.nurseFindings.notes ? (
              <DetailRow label="Nurse Notes" value={request.nurseFindings.notes} />
            ) : null}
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

        {/* DOCTOR STEP 1: Review Pending Request & Assign Nurse (Dropdown) */}
        {role === 'doctor' && statusLower === 'pending' ? (
          <View style={styles.actionCard} testID="doctor-assign-panel">
            <Text style={styles.sectionTitle}>Doctor Triage: Assign Nurse</Text>
            <Text style={styles.helperText}>
              Select an available campus nurse from the dropdown to dispatch for this checkup.
            </Text>
            <Text style={styles.inputLabel}>Select Campus Nurse</Text>

            {(() => {
              const chosen = nurses.find((n) => n.id === selectedNurseId);
              const avail = chosen?.availabilityStatus ?? 'available';
              const dotColor =
                avail === 'available'
                  ? COLORS.success
                  : avail === 'dispatched'
                  ? COLORS.info
                  : COLORS.danger;
              const availLabel =
                avail === 'available'
                  ? 'Available'
                  : avail === 'dispatched'
                  ? 'Dispatched'
                  : 'Day Off';

              return (
                <Pressable
                  style={styles.dropdownTrigger}
                  onPress={() => setNurseDropdownOpen(true)}
                  testID="nurse-dropdown-trigger"
                >
                  <View style={styles.dropdownLeft}>
                    <View style={[styles.availDot, { backgroundColor: dotColor }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownName} numberOfLines={1}>
                        {chosen ? chosen.name : 'Choose a nurse...'}
                      </Text>
                      {chosen ? (
                        <Text style={styles.dropdownMeta}>
                          {availLabel} • {chosen.licenseNumber || chosen.email}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <Ionicons name="chevron-down" size={18} color={COLORS.navy} />
                </Pressable>
              );
            })()}

            <Modal
              transparent
              visible={nurseDropdownOpen}
              animationType="fade"
              onRequestClose={() => setNurseDropdownOpen(false)}
            >
              <View style={styles.modalBackdrop}>
                <Pressable
                  style={StyleSheet.absoluteFill}
                  onPress={() => setNurseDropdownOpen(false)}
                />
                <View style={styles.dropdownModal}>
                  <Text style={styles.dropdownModalTitle}>Select Available Nurse</Text>
                  {nurses.map((nurseAcc) => {
                    const avail = nurseAcc.availabilityStatus ?? 'available';
                    const isDayOff = avail === 'day_off';
                    const selected = nurseAcc.id === selectedNurseId;
                    const badgeTone =
                      avail === 'available'
                        ? 'success'
                        : avail === 'dispatched'
                        ? 'info'
                        : 'danger';
                    const badgeLabel =
                      avail === 'available'
                        ? 'Available'
                        : avail === 'dispatched'
                        ? 'Dispatched'
                        : 'Day Off';

                    return (
                      <Pressable
                        key={nurseAcc.id}
                        style={[
                          styles.dropdownItem,
                          selected && styles.dropdownItemSelected,
                          isDayOff && styles.dropdownItemDisabled,
                        ]}
                        disabled={isDayOff}
                        onPress={() => {
                          setSelectedNurseId(nurseAcc.id);
                          setNurseDropdownOpen(false);
                        }}
                        testID={`nurse-option-${nurseAcc.id}`}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.dropdownItemName}>{nurseAcc.name}</Text>
                          <Text style={styles.dropdownItemMeta}>
                            {nurseAcc.licenseNumber || nurseAcc.email}
                          </Text>
                        </View>
                        <StatusBadge label={badgeLabel} tone={badgeTone} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </Modal>

            <Pressable
              style={[styles.primaryBtn, submitting && styles.disabled]}
              onPress={() => void handleAssignNurse()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Assign Nurse (Status: Assigned)</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* NURSE STEP 1: Mark En Route */}
        {role === 'personnel' && statusLower === 'assigned' ? (
          <View style={styles.actionCard} testID="nurse-enroute-panel">
            <Text style={styles.sectionTitle}>Nurse Dispatch: Start Visit</Text>
            <Text style={styles.helperText}>
              Update the checkup visit to En Route when heading to the student&apos;s boarding house.
            </Text>
            <Pressable
              style={[styles.primaryBtn, submitting && styles.disabled]}
              onPress={() => void handleVisitStatus('en_route')}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Mark En Route to Boarding House</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* NURSE STEP 2: Arrived -> In Progress */}
        {role === 'personnel' && statusLower === 'en_route' ? (
          <View style={styles.actionCard} testID="nurse-inprogress-panel">
            <Text style={styles.sectionTitle}>Nurse Visit: Arrived at Boarding House</Text>
            <Text style={styles.helperText}>
              Mark the visit as In Progress once you arrive and begin taking vital signs.
            </Text>
            <Pressable
              style={[styles.primaryBtn, submitting && styles.disabled]}
              onPress={() => void handleVisitStatus('in_progress')}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Arrived — Start Checkup (In Progress)</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* NURSE STEP 3 (or Connector B: Returned to Nurse): Enter Vitals, Observations & Notes */}
        {role === 'personnel' &&
        (statusLower === 'in_progress' || statusLower === 'returned_to_nurse') ? (
          <View style={styles.actionCard} testID="nurse-checkup-panel">
            <Text style={styles.sectionTitle}>Record Vital Signs &amp; Observations</Text>
            {statusLower === 'returned_to_nurse' ? (
              <View style={styles.warningBox}>
                <Text style={styles.warningText}>
                  Returned by Physician:{' '}
                  {timelineEntries[timelineEntries.length - 1]?.notes ||
                    'Please review and update findings.'}
                </Text>
              </View>
            ) : null}
            <Text style={styles.helperText}>
              Diagnosis and prescription are blocked for nurses and reserved for the Campus
              Physician. Submitting creates a DRAFT certificate (student is not notified yet).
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

            <Text style={styles.inputLabel}>Additional Notes</Text>
            <TextInput
              style={styles.input}
              value={nurseNotes}
              onChangeText={setNurseNotes}
              placeholder="Optional notes for the Campus Physician"
            />

            <Pressable
              style={[styles.primaryBtn, submitting && styles.disabled]}
              onPress={() => void handleSubmitNurseDraft()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Create Draft Certificate &amp; Send to Doctor</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* DOCTOR STEP 2: Validate Findings, Apply Digital Signature & Sign & Send */}
        {role === 'doctor' && statusLower === 'awaiting_doctor_validation' ? (
          <View style={styles.actionCard} testID="doctor-validate-panel">
            <Text style={styles.sectionTitle}>Doctor Validation &amp; Sign-Off</Text>
            <Text style={styles.helperText}>
              Review the nurse&apos;s draft. If complete and correct, enter official findings and
              apply your saved digital signature to seal and notify the student.
            </Text>

            <Text style={styles.inputLabel}>Official Diagnosis *</Text>
            <TextInput
              style={styles.input}
              value={diagnosis}
              onChangeText={setDiagnosis}
              placeholder="e.g. Acute Viral Upper Respiratory Infection"
            />

            <Text style={styles.inputLabel}>Prescribed Medication *</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={medication}
              onChangeText={setMedication}
              multiline
              numberOfLines={2}
              placeholder="e.g. Paracetamol 500mg q6h PRN fever"
            />

            <Text style={styles.inputLabel}>Recommendations</Text>
            <TextInput
              style={styles.input}
              value={recommendations}
              onChangeText={setRecommendations}
              placeholder="e.g. Bed rest, oral rehydration, follow-up if fever persists"
            />

            <Text style={styles.inputLabel}>Excused Dates</Text>
            <TextInput
              style={styles.input}
              value={excusedDates}
              onChangeText={setExcusedDates}
              placeholder="e.g. Dec 28 – Dec 30, 2026 (3 Days)"
            />

            <Text style={styles.inputLabel}>Validity Date</Text>
            <TextInput
              style={styles.input}
              value={validUntil}
              onChangeText={setValidUntil}
              placeholder="e.g. Jan 04, 2027"
            />

            <View style={styles.sigBox}>
              <Text style={styles.sigLabel}>Saved Digital Signature</Text>
              {user?.signatureUri ? (
                <SignatureImage uri={user.signatureUri} height={72} />
              ) : (
                <Text style={styles.sigHint}>
                  Tip: Upload your handwritten signature image in Profile settings.
                </Text>
              )}
              <Text style={styles.sigName}>{user?.name}</Text>
              <Text style={styles.sigLicense}>
                {user?.licenseNumber ? `PRC License: ${user.licenseNumber}` : 'Verified Campus Physician'}
              </Text>
            </View>

            <Pressable
              style={[styles.successBtn, submitting && styles.disabled]}
              onPress={() => void handleValidateAndSign()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Apply Digital Signature — Sign &amp; Send</Text>
              )}
            </Pressable>

            <Text style={styles.inputLabel}>Findings Incomplete? Return with Correction Note</Text>
            <TextInput
              style={styles.input}
              value={returnNotes}
              onChangeText={setReturnNotes}
              placeholder="Specify missing vitals or corrections needed"
            />
            <Pressable
              style={[styles.dangerBtn, submitting && styles.disabled]}
              onPress={() => void handleReturnToNurse()}
              disabled={submitting}
            >
              <Text style={styles.dangerBtnText}>Return Draft to Nurse</Text>
            </Pressable>
          </View>
        ) : null}

        {canCancel ? (
          <View style={styles.card} testID="cancel-request-panel">
            <Text style={styles.sectionTitle}>Cancel Checkup Request</Text>
            <Text style={styles.helperText}>
              Feeling better or no longer need an off-site visit? You can cancel this request before
              the checkup begins.
            </Text>
            <Text style={styles.inputLabel}>Reason (Optional)</Text>
            <TextInput
              style={styles.input}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="e.g. Fever subsided / visited clinic in person"
            />
            <Pressable
              style={[styles.dangerBtn, submitting && styles.disabled]}
              onPress={handleCancelRequest}
              disabled={submitting}
              testID="cancel-request-button"
            >
              <Text style={styles.dangerBtnText}>Cancel Request</Text>
            </Pressable>
          </View>
        ) : null}

        {role !== 'personnel' ? (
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
        ) : null}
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
  stepperCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  stepperTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase' },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepItem: { alignItems: 'center', flex: 1, gap: 4 },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: COLORS.success },
  stepDotActive: { backgroundColor: COLORS.gold },
  stepNum: { fontSize: 11, fontWeight: '800', color: COLORS.textMuted },
  stepNumLight: { color: '#FFFFFF' },
  stepLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600' },
  stepLabelActive: { color: COLORS.navy, fontWeight: '800' },
  stepLabelDone: { color: COLORS.success, fontWeight: '700' },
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
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginTop: 4,
  },
  dropdownLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  availDot: { width: 10, height: 10, borderRadius: 5 },
  dropdownName: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  dropdownMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  dropdownModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  dropdownModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: 4,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  dropdownItemSelected: {
    borderColor: COLORS.navy,
    backgroundColor: '#F8FAFC',
  },
  dropdownItemDisabled: {
    opacity: 0.5,
  },
  dropdownItemName: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  dropdownItemMeta: { fontSize: 11, color: COLORS.textMuted },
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
  warningBox: { backgroundColor: COLORS.warningSoft, padding: 10, borderRadius: 10 },
  warningText: { color: COLORS.navy, fontSize: 12, fontWeight: '600' },
  sigBox: {
    backgroundColor: COLORS.infoSoft,
    borderRadius: 10,
    padding: 12,
    marginTop: 4,
    gap: 2,
  },
  sigLabel: { fontSize: 11, fontWeight: '700', color: COLORS.info, textTransform: 'uppercase' },
  sigImage: { width: '100%', height: 72, marginVertical: 4 },
  sigHint: { fontSize: 11, color: COLORS.warning, fontStyle: 'italic', marginVertical: 2 },
  sigName: { fontSize: 15, fontWeight: '800', color: COLORS.navy, fontStyle: 'italic' },
  sigLicense: { fontSize: 12, color: COLORS.navyLight },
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
