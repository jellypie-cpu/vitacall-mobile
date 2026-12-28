import { useAuthStore } from '../authStore';

const mockGetStoredLocalUser = jest.fn();

jest.mock('../../services/authService', () => ({
  getStoredLocalUser: (...args: unknown[]) => mockGetStoredLocalUser(...args),
  loginUser: jest.fn(),
  registerStudent: jest.fn(),
  updateUserProfile: jest.fn(),
  logoutUser: jest.fn(),
}));

describe('authStore.hydrateSession', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      user: null,
      isHydrating: true,
      hydrationError: null,
      isSubmitting: false,
      error: null,
    });
  });

  test('restores saved local user from AsyncStorage', async () => {
    mockGetStoredLocalUser.mockResolvedValueOnce({
      id: 'local-1',
      name: 'Juan Dela Cruz',
      email: 'juan@ustp.edu.ph',
      role: 'requester',
    });

    await useAuthStore.getState().hydrateSession();

    expect(useAuthStore.getState().user?.email).toBe('juan@ustp.edu.ph');
    expect(useAuthStore.getState().hydrationError).toBeNull();
    expect(useAuthStore.getState().isHydrating).toBe(false);
  });

  test('leaves user null when no local session exists', async () => {
    mockGetStoredLocalUser.mockResolvedValueOnce(null);

    await useAuthStore.getState().hydrateSession();

    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().hydrationError).toBeNull();
    expect(useAuthStore.getState().isHydrating).toBe(false);
  });

  test('sets hydrationError when reading local storage fails', async () => {
    mockGetStoredLocalUser.mockRejectedValueOnce(new Error('Storage read failed'));

    await useAuthStore.getState().hydrateSession();

    expect(useAuthStore.getState().hydrationError).toBe('Storage read failed');
    expect(useAuthStore.getState().isHydrating).toBe(false);
  });
});
