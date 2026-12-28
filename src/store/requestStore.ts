import { create } from 'zustand';
import {
  Announcement,
  CheckupRequest,
  CreateCheckupPayload,
  MedicalCertificate,
} from '../types/models';
import {
  createCheckupRequest,
  fetchAnnouncements,
  fetchCertificates,
  fetchCheckupRequests,
} from '../services/clinicalService';

/**
 * Performance Optimization: 60-second in-memory query cache to prevent redundant
 * network calls when switching tabs. Pull-to-refresh passes forceRefresh = true.
 */
const CACHE_TTL_MS = 60_000;

interface RequestState {
  requests: CheckupRequest[];
  certificates: MedicalCertificate[];
  announcements: Announcement[];
  loading: boolean;
  submitting: boolean;
  error: string | null;
  lastFetchedAt: number | null;
  lastFetchDurationMs: number | null;
  cacheHitCount: number;
  fetchDashboardData: (forceRefresh?: boolean) => Promise<void>;
  submitCheckup: (payload: CreateCheckupPayload) => Promise<CheckupRequest>;
  reset: () => void;
}

export const useRequestStore = create<RequestState>((set, get) => ({
  requests: [],
  certificates: [],
  announcements: [],
  loading: false,
  submitting: false,
  error: null,
  lastFetchedAt: null,
  lastFetchDurationMs: null,
  cacheHitCount: 0,

  fetchDashboardData: async (forceRefresh = false) => {
    const state = get();
    const now = Date.now();
    if (
      !forceRefresh &&
      state.lastFetchedAt !== null &&
      now - state.lastFetchedAt < CACHE_TTL_MS &&
      !state.error
    ) {
      set({ cacheHitCount: state.cacheHitCount + 1, lastFetchDurationMs: 0 });
      return;
    }

    set({ loading: true, error: null });
    const start = Date.now();
    try {
      const [requests, certificates, announcements] = await Promise.all([
        fetchCheckupRequests(),
        fetchCertificates(),
        fetchAnnouncements().catch(() => [] as Announcement[]),
      ]);
      set({
        requests,
        certificates,
        announcements,
        loading: false,
        error: null,
        lastFetchedAt: Date.now(),
        lastFetchDurationMs: Date.now() - start,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to load health records.';
      set({ loading: false, error: message });
    }
  },

  submitCheckup: async (payload) => {
    set({ submitting: true, error: null });
    try {
      const created = await createCheckupRequest(payload);
      set((state) => ({
        requests: [created, ...state.requests],
        submitting: false,
        lastFetchedAt: Date.now(),
      }));
      return created;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Could not submit checkup request.';
      set({ submitting: false, error: message });
      throw err;
    }
  },

  reset: () =>
    set({
      requests: [],
      certificates: [],
      announcements: [],
      loading: false,
      submitting: false,
      error: null,
      lastFetchedAt: null,
      lastFetchDurationMs: null,
      cacheHitCount: 0,
    }),
}));
