import { useAuthStore } from '../authStore';
import { ApiError } from '../../services/api';

const mockGetToken = jest.fn();
const mockDeleteToken = jest.fn();
const mockFetchCurrentUser = jest.fn();

jest.mock('../../services/api', () => {
  const actual = jest.requireActual('../../services/api');
  return {
    ...actual,
    getToken: (...args: unknown[]) => mockGetToken(...args),
    deleteToken: (...args: unknown[]) => mockDeleteToken(...args),
  };
});

jest.mock('../../services/authService', () => ({
  fetchCurrentUser: (...args: unknown[]) => mockFetchCurrentUser(...args),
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
      token: null,
      isHydrating: true,
      hydrationError: null,
      isSubmitting: false,
      error: null,
    });
  });

  test('deletes saved token and signs out on 401 Unauthorized', async () => {
    mockGetToken.mockResolvedValueOnce('expired-jwt');
    mockFetchCurrentUser.mockRejectedValueOnce(new ApiError('Unauthorized', 401));

    await useAuthStore.getState().hydrateSession();

    expect(mockDeleteToken).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().hydrationError).toBeNull();
    expect(useAuthStore.getState().isHydrating).toBe(false);
  });

  test('deletes saved token and signs out on 403 Forbidden', async () => {
    mockGetToken.mockResolvedValueOnce('revoked-jwt');
    mockFetchCurrentUser.mockRejectedValueOnce(new ApiError('Forbidden', 403));

    await useAuthStore.getState().hydrateSession();

    expect(mockDeleteToken).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().hydrationError).toBeNull();
  });

  test('keeps saved token and sets hydrationError on network error (status 0)', async () => {
    mockGetToken.mockResolvedValueOnce('valid-jwt');
    mockFetchCurrentUser.mockRejectedValueOnce(
      new ApiError('Unable to reach VitaCall server. Please check your connection and try again.', 0)
    );

    await useAuthStore.getState().hydrateSession();

    expect(mockDeleteToken).not.toHaveBeenCalled();
    expect(useAuthStore.getState().hydrationError).toContain('Unable to reach VitaCall server');
    expect(useAuthStore.getState().isHydrating).toBe(false);
  });

  test('keeps saved token and sets hydrationError on timeout (status 408)', async () => {
    mockGetToken.mockResolvedValueOnce('valid-jwt');
    mockFetchCurrentUser.mockRejectedValueOnce(
      new ApiError('Request timed out. Please check your internet connection.', 408)
    );

    await useAuthStore.getState().hydrateSession();

    expect(mockDeleteToken).not.toHaveBeenCalled();
    expect(useAuthStore.getState().hydrationError).toContain('timed out');
    expect(useAuthStore.getState().isHydrating).toBe(false);
  });
});
