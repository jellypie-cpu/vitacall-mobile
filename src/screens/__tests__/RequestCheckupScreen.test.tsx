import { fireEvent, render } from '@testing-library/react-native';
import { RequestCheckupScreen } from '../RequestCheckupScreen';
import { useAuthStore } from '../../store/authStore';
import { useRequestStore } from '../../store/requestStore';
import { useConfirmStore } from '../../store/confirmStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));

describe('RequestCheckupScreen pending request reminder', () => {
  beforeEach(() => {
    useConfirmStore.setState({ current: null });
  });

  test('shows reminder banner and opens confirmation dialog when student already has an active request', () => {
    const mockSubmit = jest.fn().mockResolvedValue(undefined);
    const mockNavigate = jest.fn();

    useAuthStore.setState({
      user: {
        id: 'USR-DEMO-1',
        name: 'Juan Dela Cruz',
        email: 'student@ustp.edu.ph',
        role: 'requester',
        boardingHouse: 'Villa Rosa Rm 4',
        address: 'Poblacion, Villanueva',
      },
      isHydrating: false,
      hydrationError: null,
    });

    useRequestStore.setState({
      requests: [
        {
          id: 'REQ-999',
          userId: 'USR-DEMO-1',
          studentName: 'Juan Dela Cruz',
          studentId: '2024-30123',
          urgency: 'moderate',
          symptoms: ['High Fever'],
          status: 'pending',
          createdAt: '2026-12-28T08:00:00.000Z',
        },
      ],
      submitting: false,
      submitCheckup: mockSubmit,
    });

    const navigation = { navigate: mockNavigate } as never;
    const route = { key: 'RequestCheckup', name: 'RequestCheckup', params: undefined } as never;

    const { getByTestId, getByText } = render(
      <RequestCheckupScreen navigation={navigation} route={route} />
    );

    expect(getByTestId('pending-request-reminder')).toBeTruthy();
    expect(getByText('Active Checkup Request Pending')).toBeTruthy();

    fireEvent.press(getByText('High Fever'));
    fireEvent.press(getByTestId('submit-checkup-button'));

    const dialog = useConfirmStore.getState().current;
    expect(dialog?.title).toBe('Pending Request Reminder');
    expect(dialog?.message).toContain('REQ-999');
    expect(mockSubmit).not.toHaveBeenCalled();
  });
});
