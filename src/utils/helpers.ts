import { MedicalCertificate } from '../types/models';

export type BadgeTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export function getCertificateBadge(
  cert: Pick<MedicalCertificate, 'status' | 'isDraft' | 'integrityVerified'>,
  options: { showIntegrityLabel?: boolean } = {}
): { label: string; tone: BadgeTone } {
  const status = (cert.status || '').toLowerCase();

  if (status === 'revoked') {
    return { label: 'Revoked', tone: 'danger' };
  }

  if (cert.isDraft || status === 'draft') {
    return { label: 'Draft', tone: 'warning' };
  }

  if (status === 'valid' || status === 'issued') {
    return {
      label:
        options.showIntegrityLabel && cert.integrityVerified
          ? 'HMAC-SHA256 VERIFIED'
          : cert.status,
      tone: 'success',
    };
  }

  return { label: cert.status || 'Pending', tone: 'warning' };
}

export function mergeGpsIntoLandmark(
  prev: string,
  latitude: number,
  longitude: number
): string {
  const coordsText = `GPS: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  const cleaned = prev
    .replace(/\s*\(GPS:\s*-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?\)/gi, '')
    .replace(/^GPS:\s*-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/gi, '')
    .trim();
  return cleaned ? `${cleaned} (${coordsText})` : coordsText;
}
