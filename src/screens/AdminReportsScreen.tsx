import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getLocalCertificates, getLocalRequests } from '../services/localDb';
import { fetchAllUsers } from '../services/authService';
import { useToastStore } from '../store/toastStore';
import { CheckupRequest, MedicalCertificate, User } from '../types/models';
import {
  exportReportExcelCsv,
  exportReportPdf,
  generateAnalyticsReport,
  printReport,
  ReportPeriod,
} from '../utils/reportExport';
import { COLORS } from '../constants/theme';

const PERIODS: Array<{ key: ReportPeriod; label: string }> = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'custom', label: 'Custom' },
];

export function AdminReportsScreen() {
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [customStart, setCustomStart] = useState('2026-12-01');
  const [customEnd, setCustomEnd] = useState('2026-12-31');
  const [requests, setRequests] = useState<CheckupRequest[]>([]);
  const [certificates, setCertificates] = useState<MedicalCertificate[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'pdf' | 'csv' | 'print' | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [reqs, certs, allUsers] = await Promise.all([
          getLocalRequests(),
          getLocalCertificates(),
          fetchAllUsers(),
        ]);
        setRequests(reqs);
        setCertificates(certs);
        setUsers(allUsers);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const report = useMemo(
    () =>
      generateAnalyticsReport({
        period,
        customStart,
        customEnd,
        allRequests: requests,
        allCertificates: certificates,
        allUsers: users,
      }),
    [period, customStart, customEnd, requests, certificates, users]
  );

  const handleExport = async (mode: 'pdf' | 'csv' | 'print') => {
    setExporting(mode);
    try {
      if (mode === 'pdf') await exportReportPdf(report);
      else if (mode === 'csv') await exportReportExcelCsv(report);
      else await printReport(report);

      useToastStore
        .getState()
        .showPopup(
          mode === 'print' ? 'Print Opened' : 'Report Exported',
          `${report.periodLabel} report ready (${mode.toUpperCase()}).`,
          'success'
        );
    } catch (err: unknown) {
      useToastStore
        .getState()
        .showPopup(
          'Export Failed',
          err instanceof Error ? err.message : 'Unable to export report.',
          'danger'
        );
    } finally {
      setExporting(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.navy} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <Text style={styles.title}>System Reports &amp; Analytics</Text>
        <Text style={styles.subtitle}>
          Generate accurate clinical surveillance reports from stored records and export to PDF,
          Excel (CSV), or Print.
        </Text>

        <View style={styles.periodRow}>
          {PERIODS.map((p) => {
            const active = period === p.key;
            return (
              <Pressable
                key={p.key}
                style={[styles.periodChip, active && styles.periodChipActive]}
                onPress={() => setPeriod(p.key)}
                testID={`report-period-${p.key}`}
              >
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {period === 'custom' ? (
          <View style={styles.dateRow}>
            <View style={styles.dateCol}>
              <Text style={styles.label}>Start Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={customStart}
                onChangeText={setCustomStart}
                placeholder="2026-12-01"
              />
            </View>
            <View style={styles.dateCol}>
              <Text style={styles.label}>End Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={customEnd}
                onChangeText={setCustomEnd}
                placeholder="2026-12-31"
              />
            </View>
          </View>
        ) : null}
      </View>

      {/* 2x2 Bento Summary */}
      <View style={styles.bentoGrid}>
        <View style={styles.bentoTile}>
          <Text style={styles.bentoNum}>{report.totalRequests}</Text>
          <Text style={styles.bentoLabel}>Total Requests</Text>
        </View>
        <View style={styles.bentoTile}>
          <Text style={styles.bentoNum}>{report.completedCount}</Text>
          <Text style={styles.bentoLabel}>Completed</Text>
        </View>
        <View style={styles.bentoTile}>
          <Text style={styles.bentoNum}>{report.certificatesIssued}</Text>
          <Text style={styles.bentoLabel}>Certs Signed</Text>
        </View>
        <View style={styles.bentoTile}>
          <Text style={styles.bentoNum}>{report.totalUsers}</Text>
          <Text style={styles.bentoLabel}>Total Users</Text>
        </View>
      </View>

      {/* Urgency & Top Symptoms */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Urgency Breakdown</Text>
        <View style={styles.urgencyRow}>
          <View style={[styles.urgPill, { backgroundColor: COLORS.infoSoft }]}>
            <Text style={[styles.urgText, { color: COLORS.info }]}>
              Mild: {report.urgencyBreakdown.mild}
            </Text>
          </View>
          <View style={[styles.urgPill, { backgroundColor: COLORS.warningSoft }]}>
            <Text style={[styles.urgText, { color: COLORS.warning }]}>
              Moderate: {report.urgencyBreakdown.moderate}
            </Text>
          </View>
          <View style={[styles.urgPill, { backgroundColor: COLORS.dangerSoft }]}>
            <Text style={[styles.urgText, { color: COLORS.danger }]}>
              High: {report.urgencyBreakdown.high}
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionTitle, { marginTop: 10 }]}>Top Reported Symptoms</Text>
        {report.topSymptoms.length === 0 ? (
          <Text style={styles.subtitle}>No symptoms recorded in this period.</Text>
        ) : (
          report.topSymptoms.map((s) => (
            <View key={s.symptom} style={styles.symptomRow}>
              <Text style={styles.symptomName}>{s.symptom}</Text>
              <Text style={styles.symptomCount}>{s.count}</Text>
            </View>
          ))
        )}
      </View>

      {/* Export Controls */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Export Report ({report.periodLabel})</Text>
        <View style={styles.exportRow}>
          <Pressable
            style={[styles.exportBtn, { backgroundColor: COLORS.navy }]}
            onPress={() => void handleExport('pdf')}
            disabled={exporting !== null}
          >
            <Ionicons name="document-outline" size={16} color="#FFFFFF" />
            <Text style={styles.exportText}>{exporting === 'pdf' ? '...' : 'PDF'}</Text>
          </Pressable>
          <Pressable
            style={[styles.exportBtn, { backgroundColor: COLORS.success }]}
            onPress={() => void handleExport('csv')}
            disabled={exporting !== null}
          >
            <Ionicons name="grid-outline" size={16} color="#FFFFFF" />
            <Text style={styles.exportText}>{exporting === 'csv' ? '...' : 'Excel / CSV'}</Text>
          </Pressable>
          <Pressable
            style={[styles.exportBtn, { backgroundColor: COLORS.info }]}
            onPress={() => void handleExport('print')}
            disabled={exporting !== null}
          >
            <Ionicons name="print-outline" size={16} color="#FFFFFF" />
            <Text style={styles.exportText}>{exporting === 'print' ? '...' : 'Print'}</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg },
  container: { padding: 16, backgroundColor: COLORS.bg, gap: 14, paddingBottom: 36 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.navy },
  subtitle: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18 },
  periodRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  periodChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  periodChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  periodText: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  periodTextActive: { color: '#FFFFFF' },
  dateRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  dateCol: { flex: 1, gap: 4 },
  label: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.text,
  },
  bentoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  bentoTile: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 2,
  },
  bentoNum: { fontSize: 22, fontWeight: '800', color: COLORS.navy },
  bentoLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  urgencyRow: { flexDirection: 'row', gap: 8 },
  urgPill: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  urgText: { fontSize: 12, fontWeight: '700' },
  symptomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  symptomName: { fontSize: 13, color: COLORS.text, fontWeight: '600' },
  symptomCount: { fontSize: 13, color: COLORS.navy, fontWeight: '800' },
  exportRow: { flexDirection: 'row', gap: 8 },
  exportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
  },
  exportText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
