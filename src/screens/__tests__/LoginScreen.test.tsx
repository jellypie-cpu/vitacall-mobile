import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { LoginScreen } from '../LoginScreen';
import { useAuthStore } from '../../store/authStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
} as unknown as Parameters<typeof LoginScreen>[0]['navigation'];

const mockRoute = {
  key: 'Login-1',
  name: 'Login' as const,
  params: undefined,
};

describe('LoginScreen flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      user: null,
      isHydrating: false,
      isSubmitting: false,
      error: null,
    });
  });

  test('shows validation error when email is empty or invalid', () => {
    const { getByTestId, getByText } = render(
      <LoginScreen navigation={mockNavigation} route={mockRoute} />
    );

    fireEvent.press(getByTestId('login-submit-button'));
    expect(getByText('Email address is required.')).toBeTruthy();

    fireEvent.changeText(getByTestId('login-email-input'), 'invalid-email');
    fireEvent.press(getByTestId('login-submit-button'));
    expect(getByText('Please enter a valid email address.')).toBeTruthy();
  });

  test('calls login store action with valid credentials', async () => {
    const mockLogin = jest.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ login: mockLogin });

    const { getByTestId } = render(
      <LoginScreen navigation={mockNavigation} route={mockRoute} />
    );

    fireEvent.changeText(getByTestId('login-email-input'), 'student@ustp.edu.ph');
    fireEvent.changeText(getByTestId('login-password-input'), 'Password123!');
    fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('student@ustp.edu.ph', 'Password123!');
    });
  });
});
