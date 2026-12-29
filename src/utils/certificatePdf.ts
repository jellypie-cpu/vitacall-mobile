import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { MedicalCertificate } from '../types/models';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildCertificateQrPayload(verificationCode: string): string {
  return `https://vitacall.ustp.edu.ph/#verify?code=${encodeURIComponent(
    verificationCode.trim().toUpperCase()
  )}`;
}

export function buildCertificateHtml(cert: MedicalCertificate): string {
  const issuedDate = cert.issuedAt ? new Date(cert.issuedAt).toLocaleDateString() : 'N/A';
  const rows: Array<[string, string]> = [
    ['Verification Code', cert.verificationCode],
    ['Student Name', cert.studentName],
    ['Student ID', cert.studentId || 'N/A'],
    ['Course & Year', cert.courseAndYear || 'N/A'],
    ['Boarding House', cert.boardingHouse || 'N/A'],
    ['Clinical Diagnosis', cert.diagnosis || 'Pending Doctor Validation'],
    ['Medication & Care', cert.prescribedMedication || 'N/A'],
    ['Recommendations', cert.recommendations || 'N/A'],
    ['Excused Dates', cert.excusedDates || 'N/A'],
    ['Date Issued', issuedDate],
    ['Valid Until', cert.validUntil || 'N/A'],
    ['Examining Nurse', cert.issuerName || 'N/A'],
    [
      'Signing Physician',
      cert.approverName
        ? `${cert.approverName}${cert.approverLicense ? ` (${cert.approverLicense})` : ''}`
        : 'Pending',
    ],
  ];

  const rowsHtml = rows
    .map(
      ([label, val]) => `
        <tr>
          <td class="label">${escapeHtml(label)}</td>
          <td class="val">${escapeHtml(val)}</td>
        </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>VitaCall Medical Certificate - ${escapeHtml(cert.verificationCode)}</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; padding: 28px; }
      .header { background: #0F172A; color: #FFFFFF; padding: 20px; border-radius: 12px; text-align: center; }
      .inst { font-size: 11px; letter-spacing: 1px; color: #CBD5E1; text-transform: uppercase; }
      .title { font-size: 20px; font-weight: 800; margin: 6px 0; }
      .code { display: inline-block; background: rgba(245, 158, 11, 0.22); color: #F59E0B; padding: 4px 12px; border-radius: 999px; font-weight: 800; font-size: 13px; }
      table { width: 100%; border-collapse: collapse; margin-top: 20px; }
      td { padding: 10px 8px; border-bottom: 1px solid #E2E8F0; font-size: 13px; vertical-align: top; }
      td.label { width: 34%; color: #64748B; font-weight: 600; }
      td.val { font-weight: 700; color: #0F172A; }
      .seal { margin-top: 20px; padding: 12px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; font-size: 11px; color: #475569; word-break: break-all; }
      .sig-block { margin-top: 22px; text-align: center; }
      .sig-img { max-height: 76px; max-width: 240px; object-fit: contain; }
      .sig-line { width: 220px; border-top: 1px solid #94A3B8; margin: 6px auto 4px; }
      .sig-name { font-size: 13px; font-weight: 800; color: #0F172A; }
      .sig-lic { font-size: 11px; color: #64748B; }
      .footer { margin-top: 24px; font-size: 11px; color: #64748B; text-align: center; }
    </style>
  </head>
  <body>
    <div class="header">
      <div class="inst">USTP Villanueva Campus Health Center</div>
      <div class="title">OFFICIAL MEDICAL CERTIFICATE</div>
      <div class="code">${escapeHtml(cert.verificationCode)}</div>
    </div>
    <table>${rowsHtml}</table>
    ${
      cert.approverSignatureUri
        ? `<div class="sig-block">
            <img class="sig-img" src="${escapeHtml(cert.approverSignatureUri)}" alt="Physician Signature" />
            <div class="sig-line"></div>
            <div class="sig-name">${escapeHtml(cert.approverName || 'Campus Physician')}</div>
            ${
              cert.approverLicense
                ? `<div class="sig-lic">PRC License: ${escapeHtml(cert.approverLicense)}</div>`
                : ''
            }
          </div>`
        : ''
    }
    ${
      cert.integrityHash
        ? `<div class="seal"><strong>SHA-256 Integrity Seal:</strong> ${escapeHtml(
            cert.integrityHash
          )}</div>`
        : ''
    }
    <div class="footer">
      Verify authenticity by scanning the certificate QR code or entering ${escapeHtml(
        cert.verificationCode
      )} in VitaCall.
    </div>
  </body>
</html>`;
}

export async function exportCertificatePdf(cert: MedicalCertificate): Promise<void> {
  const html = buildCertificateHtml(cert);

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('PDF sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: `VitaCall Medical Certificate (${cert.verificationCode})`,
    UTI: 'com.adobe.pdf',
  });
}
