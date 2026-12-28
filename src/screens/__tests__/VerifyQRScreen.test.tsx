import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { VerifyQRScreen } from '../VerifyQRScreen';

const mockVerifyPublic = jest.fn();

jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: false }, jest.fn()],
}));

jest.mock('../../services/clinicalService', () => ({
  verifyCertificatePublic: (...args: unknown[]) => mockVerifyPublic(...args),
}));

describe('VerifyQRScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows a failure message when backend returns verified: false', async () => {
    mockVerifyPublic.mockResolvedValueOnce({
      verified: false,
      message: 'Certificate code not found or revoked.',
    });

    const { getByPlaceholderText, getByText } = render(<VerifyQRScreen />);

    fireEvent.changeText(getByPlaceholderText('e.g. USTP-VC-98421'), 'USTP-VC-00000');
    fireEvent.press(getByText('Verify Certificate'));

    await waitFor(() => {
      expect(getByText('Verification Failed')).toBeTruthy();
      expect(getByText('Certificate code not found or revoked.')).toBeTruthy();
    });
  });
});
