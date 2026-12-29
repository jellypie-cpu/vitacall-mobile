import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import {
  fetchAllUsers,
  getCorDocumentSignedUrl,
  reviewStudentVerification,
} from '../services/authService';
import { useToastStore } from '../store/toastStore';
import { User } from '../types/models';
import { StatusBadge } from '../components/StatusBadge';
import { COLORS } from '../constants/theme';

type CorFilter = 'pending' | 'all' | 'verified' | 'rejected';

export function AdminCorScreen() {
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<CorFilter>('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [openingCorId, setOpeningCorId] = useState<string | null>(null);

  // Reject Reason Modal state
  const [rejectTarget, setRejectTarget] = useState<User | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const showPopup = useToastStore((s) => s.showPopup);

  const loadStudents = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const allUsers = await fetchAllUsers();
      setStudents(allUsers.filter((u) => u.role === 'requester'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const counts = {
    pending: students.filter((s) => s.verificationStatus === 'pending').length,
    verified: students.filter((s) => s.verificationStatus === 'verified').length,
    rejected: students.filter((s) => s.verificationStatus === 'rejected').length,
    all: students.length,
  };

  const filteredStudents = students.filter((s) => {
    if (filter === 'all') return true;
    return (s.verificationStatus ?? 'unverified') === filter;
  });

  const handleOpenCorPdf = async (student: User) => {
    if (!student.corFileUri) {
      showPopup('No COR File', 'This student has not uploaded a COR PDF yet.', 'warning');
      return;
    }
    setOpeningCorId(student.id);
    try {
      const url = await getCorDocumentSignedUrl(student.corFileUri);
      if (url.startsWith('file://') && Platform.OS !== 'web') {
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(url, { mimeType: 'application/pdf' });
          return;
        }
      }
      await Linking.openURL(url);
    } catch (err: unknown) {
      showPopup(
        'Cannot Open COR PDF',
        err instanceof Error ? err.message : 'Unable to open the uploaded PDF file.',
        'danger'
      );
    } finally {
      setOpeningCorId(null);
    }
  };

  const handleApproveCor = async (student: User) => {
    setProcessingId(student.id);
    try {
      const updated = await reviewStudentVerification(student.id, 'verified');
      setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      showPopup(
        'COR Approved',
        `${student.name} is now verified and can submit checkup requests.`,
        'success'
      );
    } catch (err: unknown) {
      showPopup(
        'Approval Failed',
        err instanceof Error ? err.message : 'Unable to approve COR.',
        'danger'
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenRejectModal = (student: User) => {
    setRejectTarget(student);
    setRejectReason('');
    setRejectError(null);
  };

  const handleCloseRejectModal = () => {
    if (processingId) return;
    setRejectTarget(null);
    setRejectReason('');
    setRejectError(null);
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const clean = rejectReason.trim();
    if (!clean) {
      setRejectError('Please enter a clear reason explaining why this COR was rejected.');
      return;
    }

    setProcessingId(rejectTarget.id);
    setRejectError(null);
    try {
      const updated = await reviewStudentVerification(rejectTarget.id, 'rejected', clean);
      const rejectedName = rejectTarget.name;
      setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setRejectTarget(null);
      setRejectReason('');
      showPopup(
        'COR Rejected',
        `${rejectedName} has been notified with your rejection reason.`,
        'info'
      );
    } catch (err: unknown) {
      setRejectError(err instanceof Error ? err.message : 'Unable to reject COR.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadStudents(true)} />
        }
      >
        {/* Summary Bento */}
        <View style={styles.bentoRow}>
          <View style={[styles.bentoCard, { borderLeftColor: COLORS.warning }]}>
            <Text style={styles.bentoValue}>{counts.pending}</Text>
            <Text style={styles.bentoLabel}>Pending Review</Text>
          </View>
          <View style={[styles.bentoCard, { borderLeftColor: COLORS.success }]}>
            <Text style={styles.bentoValue}>{counts.verified}</Text>
            <Text style={styles.bentoLabel}>Verified</Text>
          </View>
          <View style={[styles.bentoCard, { borderLeftColor: COLORS.danger }]}>
            <Text style={styles.bentoValue}>{counts.rejected}</Text>
            <Text style={styles.bentoLabel}>Rejected</Text>
          </View>
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'all', label: `All Students (${counts.all})` },
              { key: 'verified', label: `Verified (${counts.verified})` },
              { key: 'rejected', label: `Rejected (${counts.rejected})` },
            ] as Array<{ key: CorFilter; label: string }>
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(tab.key)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.emptyBox}>
            <ActivityIndicator size="small" color={COLORS.navy} />
            <Text style={styles.emptyText}>Loading student COR submissions...</Text>
          </View>
        ) : filteredStudents.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="document-text-outline" size={34} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Students in This View</Text>
            <Text style={styles.emptyText}>
              {filter === 'pending'
                ? 'All uploaded Certificate of Registration PDFs have been reviewed.'
                : 'No student records match this filter.'}
            </Text>
          </View>
        ) : (
          filteredStudents.map((st) => {
            const status = st.verificationStatus ?? 'unverified';
            const isBusy = processingId === st.id;
            return (
              <View key={st.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName}>{st.name}</Text>
                    <Text style={styles.studentMeta}>
                      {st.studentId || 'No Student ID'} • {st.courseAndYear || 'USTP Student'}
                    </Text>
                    <Text style={styles.studentEmail}>{st.email}</Text>
                  </View>
                  <StatusBadge
                    label={status.toUpperCase()}
                    tone={
                      status === 'verified'
                        ? 'success'
                        : status === 'pending'
                        ? 'warning'
                        : status === 'rejected'
                        ? 'danger'
                        : 'neutral'
                    }
                  />
                </View>

                <Pressable
                  style={[styles.corFileBox, st.corFileUri && styles.corFileBoxClickable]}
                  onPress={() => handleOpenCorPdf(st)}
                  disabled={!st.corFileUri || openingCorId === st.id}
                >
                  <Ionicons
                    name={st.corFileName ? 'document-attach' : 'alert-circle-outline'}
                    size={18}
                    color={st.corFileName ? COLORS.info : COLORS.textMuted}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.corFileName}>
                      {st.corFileName || 'No COR PDF uploaded yet'}
                    </Text>
                    {st.corSubmittedAt ? (
                      <Text style={styles.corDate}>
                        Uploaded {new Date(st.corSubmittedAt).toLocaleDateString()}
                      </Text>
                    ) : null}
                  </View>
                  {st.corFileUri ? (
                    openingCorId === st.id ? (
                      <ActivityIndicator size="small" color={COLORS.info} />
                    ) : (
                      <View style={styles.viewPdfPill}>
                        <Ionicons name="open-outline" size={13} color={COLORS.info} />
                        <Text style={styles.viewPdfText}>View PDF</Text>
                      </View>
                    )
                  ) : null}
                </Pressable>

                {status === 'rejected' ? (
                  <View style={styles.rejectionBox}>
                    <View style={styles.rejectionHeaderRow}>
                      <Ionicons name="close-circle" size={16} color={COLORS.danger} />
                      <Text style={styles.rejectionLabel}>
                        COR Rejected — Awaiting student re-upload
                      </Text>
                    </View>
                    {st.corRejectionReason ? (
                      <Text style={styles.rejectionText}>{st.corRejectionReason}</Text>
                    ) : null}
                  </View>
                ) : null}

                {status === 'pending' ? (
                  <View style={styles.actionRow}>
                    <Pressable
                      style={styles.rejectBtn}
                      onPress={() => handleOpenRejectModal(st)}
                      disabled={isBusy}
                    >
                      <Ionicons name="close-circle-outline" size={16} color={COLORS.danger} />
                      <Text style={styles.rejectBtnText}>Reject</Text>
                    </Pressable>
                    <Pressable
                      style={styles.approveBtn}
                      onPress={() => handleApproveCor(st)}
                      disabled={isBusy}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                          <Text style={styles.approveBtnText}>Approve COR</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* COR Rejection Reason Modal */}
      <Modal
        visible={Boolean(rejectTarget)}
        transparent
        animationType="fade"
        onRequestClose={handleCloseRejectModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIconWrap}>
                <Ionicons name="chatbox-ellipses-outline" size={20} color={COLORS.danger} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Reject COR Submission</Text>
                <Text style={styles.modalSub}>
                  Tell {rejectTarget?.name} why their COR was rejected.
                </Text>
              </View>
            </View>

            <Text style={styles.modalLabel}>Reason for Rejection (Required)</Text>
            <TextInput
              style={styles.reasonInput}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              placeholder="e.g., Uploaded COR is blurry, outdated semester, or does not match your registered Student ID."
              placeholderTextColor="#94A3B8"
              value={rejectReason}
              onChangeText={(val) => {
                setRejectReason(val);
                if (rejectError) setRejectError(null);
              }}
            />

            {rejectError ? <Text style={styles.errorText}>{rejectError}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={handleCloseRejectModal}
                disabled={Boolean(processingId)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.modalConfirmBtn}
                onPress={handleConfirmReject}
                disabled={Boolean(processingId)}
              >
                {processingId ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalConfirmText}>Confirm Reject</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bentoCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
  },
  bentoValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.navy,
  },
  bentoLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 4,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterPillActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  studentName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
  },
  studentMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  studentEmail: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 1,
  },
  corFileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  corFileBoxClickable: {
    borderColor: '#BFDBFE',
    backgroundColor: '#F8FAFF',
  },
  viewPdfPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.infoSoft,
  },
  viewPdfText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.info,
  },
  corFileName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  corDate: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  rejectionBox: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 4,
  },
  rejectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rejectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.danger,
  },
  rejectionText: {
    fontSize: 12,
    color: '#7F1D1D',
    lineHeight: 17,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  rejectBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.danger,
  },
  approveBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.success,
  },
  approveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.navy,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  modalSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
    marginTop: 4,
  },
  reasonInput: {
    minHeight: 96,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: COLORS.text,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.danger,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  modalConfirmBtn: {
    flex: 1.3,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
