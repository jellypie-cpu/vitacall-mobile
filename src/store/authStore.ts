import { create } from 'zustand';
import { RegisterPayload, User } from '../types/models';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerStudent,
  updateUserProfile,
} from '../services/authService';
import { ApiError, deleteToken, getToken } from '../services/api';

interface AuthState {
  user: User | null;
  token: string | null;
  isHydrating: boolean;
  hydrationError: string | null;
  isSubmitting: boolean;
  error: string | null;
  hydrateSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isHydrating: true,
  hydrationError: null,
  isSubmitting: false,
  error: null,

  hydrateSession: async () => {
    set({ isHydrating: true, hydrationError: null });
    try {
      const storedToken = await getToken();
      if (!storedToken) {
        set({ user: null, token: null, isHydrating: false, hydrationError: null });
        return;
      }
      const { user } = await fetchCurrentUser();
      set({ user, token: storedToken, isHydrating: false, hydrationError: null });
    } catch (err: unknown) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        await deleteToken();
        set({ user: null, token: null, isHydrating: false, hydrationError: null });
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to verify your saved session. Please check your connection and retry.';
      set({ isHydrating: false, hydrationError: message });
    }
  },

  login: async (email, password) => {
    set({ isSubmitting: true, error: null });
    try {
      const res = await loginUser(email, password);
      set({
        user: res.user,
        token: res.token,
        isSubmitting: false,
        error: null,
        hydrationError: null,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed.';
      set({ isSubmitting: false, error: message });
      throw err;
    }
  },

  register: async (payload) => {
    set({ isSubmitting: true, error: null });
    try {
      const res = await registerStudent(payload);
      set({
        user: res.user,
        token: res.token,
        isSubmitting: false,
        error: null,
        hydrationError: null,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed.';
      set({ isSubmitting: false, error: message });
      throw err;
    }
  },

  updateProfile: async (updates) => {
    set({ isSubmitting: true, error: null });
    try {
      const res = await updateUserProfile(updates);
      set({ user: res.user, isSubmitting: false, error: null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update profile.';
      set({ isSubmitting: false, error: message });
      throw err;
    }
  },

  logout: async () => {
    await logoutUser();
    set({ user: null, token: null, error: null, hydrationError: null });
  },

  clearError: () => set({ error: null }),
}));
