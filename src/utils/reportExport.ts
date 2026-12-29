import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { CheckupRequest, MedicalCertificate, User } from '../types/models';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'custom';

export interface AnalyticsReport {
  periodLabel: string;
  startDate: string;
  endDate: string;
  generatedAt: string;
  totalRequests: number;
  pendingCount: number;
  activeCount: number;
  completedCount: number;
  cancelledCount: number;
  urgencyBreakdown: { mild: number; moderate: number; high: number };
  topSymptoms: Array<{ symptom: string; count: number }>;
  certificatesIssued: number;
  certificatesRevoked: number;
  totalUsers: number;
  requests: CheckupRequest[];
}

export function getDateRangeForPeriod(
  period: ReportPeriod,
  customStart?: string,
  customEnd?: string
): { start: Date; end: Date; label: string } {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (period === 'daily') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return { start, end, label: `Daily (${start.toISOString().slice(0, 10)})` };
  }
  if (period === 'weekly') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return { start, end, label: 'Weekly (Last 7 Days)' };
  }
  if (period === 'monthly') {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return { start, end, label: 'Monthly (Last 30 Days)' };
  }

  const parsedStart = customStart ? new Date(`${customStart}T00:00:00`) : new Date(now);
  const parsedEnd = customEnd ? new Date(`${customEnd}T23:59:59.999`) : end;
  const safeStart = Number.isNaN(parsedStart.getTime()) ? new Date(0) : parsedStart;
  const safeEnd = Number.isNaN(parsedEnd.getTime()) ? end : parsedEnd;
  return {
    start: safeStart,
    end: safeEnd,
    label: `Custom (${safeStart.toISOString().slice(0, 10)} to ${safeEnd.toISOString().slice(0, 10)})`,
  };
}

export function generateAnalyticsReport(params: {
  period: ReportPeriod;
  customStart?: string;
  customEnd?: string;
  allRequests: CheckupRequest[];
  allCertificates: MedicalCertificate[];
  allUsers: User[];
}): AnalyticsReport {
  const { start, end, label } = getDateRangeForPeriod(
    params.period,
    params.customStart,
    params.customEnd
  );

  const inRangeRequests = params.allRequests.filter((r) => {
    const t = new Date(r.createdAt).getTime();
    return !Number.isNaN(t) && t >= start.getTime() && t <= end.getTime();
  });

  const inRangeCerts = params.allCertificates.filter((c) => {
    if (!c.issuedAt) return true;
    const t = new Date(c.issuedAt).getTime();
    return !Number.isNaN(t) && t >= start.getTime() && t <= end.getTime();
  });

  const urgencyBreakdown = { mild: 0, moderate: 0, high: 0 };
  const symptomCounts: Record<string, number> = {};

  for (const r of inRangeRequests) {
    const u = (r.urgency || '').toLowerCase();
    if (u === 'high' || u === 'severe') urgencyBreakdown.high += 1;
    else if (u === 'moderate') urgencyBreakdown.moderate += 1;
    else urgencyBreakdown.mild += 1;

    for (const sym of r.symptoms ?? []) {
      symptomCounts[sym] = (symptomCounts[sym] ?? 0) + 1;
    }
  }

  const topSymptoms = Object.entries(symptomCounts)
    .map(([symptom, count]) => ({ symptom, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    periodLabel: label,
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    generatedAt: new Date().toISOString(),
    totalRequests: inRangeRequests.length,
    pendingCount: inRangeRequests.filter((r) => r.status === 'pending').length,
    activeCount: inRangeRequests.filter((r) =>
      ['assigned', 'en_route', 'in_progress', 'awaiting_doctor_validation', 'returned_to_nurse'].includes(
        r.status
      )
    ).length,
    completedCount: inRangeRequests.filter((r) => r.status === 'completed').length,
    cancelledCount: inRangeRequests.filter((r) => r.status === 'cancelled').length,
    urgencyBreakdown,
    topSymptoms,
    certificatesIssued: inRangeCerts.filter((c) => !c.isDraft && c.status !== 'revoked').length,
    certificatesRevoked: inRangeCerts.filter((c) => c.status === 'revoked').length,
    totalUsers: params.allUsers.length,
    requests: inRangeRequests,
  };
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildReportHtml(report: AnalyticsReport): string {
  const rows = report.requests
    .map(
      (r) => `<tr>
        <td>${escapeHtml(r.id)}</td>
        <td>${escapeHtml(r.studentName)}</td>
        <td>${escapeHtml(r.symptoms.join(', '))}</td>
        <td>${escapeHtml(String(r.urgency).toUpperCase())}</td>
        <td>${escapeHtml(r.status.replace(/_/g, ' '))}</td>
        <td>${escapeHtml(r.createdAt.slice(0, 10))}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>VitaCall Clinical Report - ${escapeHtml(report.periodLabel)}</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #0F172A; }
      .header { background: #0F172A; color: #FFFFFF; padding: 18px; border-radius: 12px; }
      .sub { color: #CBD5E1; font-size: 12px; margin-top: 4px; }
      .grid { display: flex; gap: 12px; margin: 16px 0; }
      .card { flex: 1; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px; text-align: center; }
      .num { font-size: 20px; font-weight: 800; }
      .lbl { font-size: 11px; color: #64748B; }
      table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
      th, td { border-bottom: 1px solid #E2E8F0; padding: 8px 6px; text-align: left; }
      th { background: #F8FAFC; color: #475569; }
    </style>
  </head>
  <body>
    <div class="header">
      <h2 style="margin:0;">USTP Villanueva VitaCall — Clinical Surveillance Report</h2>
      <div class="sub">${escapeHtml(report.periodLabel)} • Generated ${escapeHtml(report.generatedAt.slice(0, 16).replace('T', ' '))}</div>
    </div>
    <div class="grid">
      <div class="card"><div class="num">${report.totalRequests}</div><div class="lbl">Total Requests</div></div>
      <div class="card"><div class="num">${report.completedCount}</div><div class="lbl">Completed</div></div>
      <div class="card"><div class="num">${report.certificatesIssued}</div><div class="lbl">Certs Signed</div></div>
      <div class="card"><div class="num">${report.totalUsers}</div><div class="lbl">Total Users</div></div>
    </div>
    <h3>Checkup Records</h3>
    <table>
      <thead><tr><th>ID</th><th>Student</th><th>Symptoms</th><th>Urgency</th><th>Status</th><th>Date</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6">No checkup requests in this date range.</td></tr>'}</tbody>
    </table>
  </body>
</html>`;
}

export function buildReportCsv(report: AnalyticsReport): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ['Request ID', 'Student', 'Student ID', 'Boarding House', 'Symptoms', 'Urgency', 'Status', 'Date'];
  const lines = [
    header.map(esc).join(','),
    ...report.requests.map((r) =>
      [
        r.id,
        r.studentName,
        r.studentId,
        r.boardingHouse || '',
        r.symptoms.join('; '),
        String(r.urgency),
        r.status,
        r.createdAt,
      ]
        .map(esc)
        .join(',')
    ),
  ];
  return lines.join('\n');
}

export async function exportReportPdf(report: AnalyticsReport): Promise<void> {
  const html = buildReportHtml(report);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: `VitaCall Report (${report.periodLabel})`,
    UTI: 'com.adobe.pdf',
  });
}

export async function printReport(report: AnalyticsReport): Promise<void> {
  const html = buildReportHtml(report);
  await Print.printAsync({ html });
}

export async function exportReportExcelCsv(report: AnalyticsReport): Promise<void> {
  const csv = buildReportCsv(report);
  const filename = `vitacall-report-${report.startDate}-to-${report.endDate}.csv`;

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const file = new File(Paths.cache, filename);
  file.write(csv);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: `Export VitaCall Excel/CSV (${report.periodLabel})`,
  });
}
