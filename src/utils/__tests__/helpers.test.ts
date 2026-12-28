import { getCertificateBadge, mergeGpsIntoLandmark } from '../helpers';

describe('getCertificateBadge', () => {
  test('shows Revoked with danger tone even when integrityVerified is true', () => {
    const badge = getCertificateBadge(
      { status: 'revoked', integrityVerified: true },
      { showIntegrityLabel: true }
    );
    expect(badge).toEqual({ label: 'Revoked', tone: 'danger' });
  });

  test('does not show a green success badge for draft certificates', () => {
    expect(getCertificateBadge({ status: 'draft' })).toEqual({
      label: 'Draft',
      tone: 'warning',
    });
    expect(getCertificateBadge({ status: 'valid', isDraft: true })).toEqual({
      label: 'Draft',
      tone: 'warning',
    });
  });

  test('shows HMAC-SHA256 VERIFIED with success tone for valid verified certificate on detail', () => {
    const badge = getCertificateBadge(
      { status: 'valid', integrityVerified: true },
      { showIntegrityLabel: true }
    );
    expect(badge).toEqual({ label: 'HMAC-SHA256 VERIFIED', tone: 'success' });
  });
});

describe('mergeGpsIntoLandmark', () => {
  test('replaces coordinates on repeated taps when landmark had only GPS', () => {
    const first = mergeGpsIntoLandmark('', 8.58765, 124.77654);
    expect(first).toBe('GPS: 8.58765, 124.77654');

    const second = mergeGpsIntoLandmark(first, 8.59123, 124.78111);
    expect(second).toBe('GPS: 8.59123, 124.78111');
  });

  test('replaces existing GPS suffix without duplicating when landmark has text', () => {
    const first = mergeGpsIntoLandmark('Blue gate near chapel', 8.58765, 124.77654);
    expect(first).toBe('Blue gate near chapel (GPS: 8.58765, 124.77654)');

    const second = mergeGpsIntoLandmark(first, 8.59123, 124.78111);
    expect(second).toBe('Blue gate near chapel (GPS: 8.59123, 124.78111)');
  });
});
