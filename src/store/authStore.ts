import { create } from 'zustand';
import { RegisterPayload, User } from '../types/models';
import {
  getStoredLocalUser,
  loginUser,
  logoutUser,
  registerStudent,
  submitCorVerification,
  updateUserProfile,
} from '../services/authService';

interface AuthState {
  user: User | null;
  isHydrating: boolean;
  hydrationError: string | null;
  isSubmitting: boolean;
  error: string | null;
  hydrateSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  submitCor: (corFile: { fileName: string; fileUri: string }) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isHydrating: true,
  hydrationError: null,
  isSubmitting: false,
  error: null,

  hydrateSession: async () => {
    set({ isHydrating: true, hydrationError: null });
    try {
      const localUser = await getStoredLocalUser();
      set({ user: localUser, isHydrating: false, hydrationError: null });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to restore saved session.';
      set({ isHydrating: false, hydrationError: message });
    }
  },

  login: async (email, password) => {
    set({ isSubmitting: true, error: null });
    try {
      const user = await loginUser(email, password);
      set({ user, isSubmitting: false, error: null, hydrationError: null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed.';
      set({ isSubmitting: false, error: message });
      throw err;
    }
  },

  register: async (payload) => {
    set({ isSubmitting: true, error: null });
    try {
      const user = await registerStudent(payload);
      set({ user, isSubmitting: false, error: null, hydrationError: null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed.';
      set({ isSubmitting: false, error: message });
      throw err;
    }
  },

  updateProfile: async (updates) => {
    const current = get().user;
    if (!current) return;
    set({ isSubmitting: true, error: null });
    try {
      const updated = await updateUserProfile(current.id, updates);
      set({ user: updated, isSubmitting: false, error: null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update profile.';
      set({ isSubmitting: false, error: message });
      throw err;
    }
  },

  submitCor: async (corFile) => {
    const current = get().user;
    if (!current) return;
    set({ isSubmitting: true, error: null });
    try {
      const updated = await submitCorVerification(current.id, corFile);
      set({ user: updated, isSubmitting: false, error: null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit COR PDF.';
      set({ isSubmitting: false, error: message });
      throw err;
    }
  },

  logout: async () => {
    await logoutUser();
    set({ user: null, error: null, hydrationError: null });
  },

  clearError: () => set({ error: null }),
}));
