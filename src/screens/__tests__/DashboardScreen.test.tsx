import { fireEvent, render } from '@testing-library/react-native';
import { DashboardScreen } from '../DashboardScreen';
import { useAuthStore } from '../../store/authStore';
import { useRequestStore } from '../../store/requestStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

describe('DashboardScreen refresh error banner', () => {
  test('shows inline error banner with retry even when cached requests are on screen', () => {
    const mockFetch = jest.fn().mockResolvedValue(undefined);
    const mockNavigate = jest.fn();

    useAuthStore.setState({
      user: {
        id: 'USR-1',
        name: 'Juan Dela Cruz',
        email: 'juan@ustp.edu.ph',
        role: 'requester',
        boardingHouse: 'Sunrise BH',
      },
      isHydrating: false,
      hydrationError: null,
    });

    useRequestStore.setState({
      requests: [
        {
          id: 'REQ-1001',
          userId: 'USR-1',
          studentName: 'Juan Dela Cruz',
          studentId: '2024-30123',
          boardingHouse: 'Sunrise BH',
          urgency: 'moderate',
          symptoms: ['High Fever'],
          status: 'pending',
          createdAt: '2026-11-12T08:30:00.000Z',
        },
      ],
      certificates: [],
      announcements: [],
      loading: false,
      error: 'Unable to reach VitaCall server. Please check your connection and try again.',
      fetchDashboardData: mockFetch,
    });

    const navigation = { navigate: mockNavigate } as never;
    const route = { key: 'DashboardHome', name: 'DashboardHome', params: undefined } as never;

    const { getByTestId, getByText } = render(
      <DashboardScreen navigation={navigation} route={route} />
    );

    expect(getByTestId('request-card-REQ-1001')).toBeTruthy();
    expect(getByTestId('refresh-error-banner')).toBeTruthy();
    expect(
      getByText('Unable to reach VitaCall server. Please check your connection and try again.')
    ).toBeTruthy();

    fireEvent.press(getByText('Retry'));
    expect(mockFetch).toHaveBeenCalledWith(true);
  });
});
