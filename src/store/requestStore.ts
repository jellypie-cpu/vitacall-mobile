import { create } from 'zustand';
import {
  Announcement,
  CheckupRequest,
  CreateCheckupPayload,
  MedicalCertificate,
} from '../types/models';
import {
  assignRequestToNurse,
  createAnnouncement,
  createCheckupRequest,
  fetchAnnouncements,
  fetchCertificates,
  fetchCheckupRequests,
  recordNurseCheckup,
  returnRequestToNurse,
  revokeCertificate,
  validateAndSignRequest,
} from '../services/clinicalService';
import { useAuthStore } from './authStore';

/**
 * Performance Optimization: 60-second in-memory query cache to prevent redundant
 * reads when switching tabs. Pull-to-refresh passes forceRefresh = true.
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
  assignNurse: (requestId: string, nurseName: string) => Promise<CheckupRequest>;
  submitNurseAssessment: (
    requestId: string,
    findings: {
      bloodPressure: string;
      temperature: string;
      pulseRate: string;
      observations: string;
    }
  ) => Promise<{ request: CheckupRequest; certificate: MedicalCertificate }>;
  validateAndSign: (
    requestId: string,
    validation: {
      diagnosis: string;
      prescribedMedication: string;
      excusedDates: string;
    }
  ) => Promise<{ request: CheckupRequest; certificate: MedicalCertificate }>;
  returnToNurse: (requestId: string, notes: string) => Promise<CheckupRequest>;
  postAnnouncement: (title: string, message: string) => Promise<Announcement>;
  revokeCert: (certId: string) => Promise<MedicalCertificate>;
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
    const user = useAuthStore.getState().user;
    if (!user) return;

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
        fetchCheckupRequests(user.id, user.role),
        fetchCertificates(user.id),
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
        err instanceof Error
          ? err.message
          : 'Unable to load records. Please retry.';
      set({ loading: false, error: message });
    }
  },

  submitCheckup: async (payload) => {
    const user = useAuthStore.getState().user;
    if (!user) {
      throw new Error('You must be signed in to submit a checkup request.');
    }
    set({ submitting: true, error: null });
    try {
      const created = await createCheckupRequest(user, payload);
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

  assignNurse: async (requestId, nurseName) => {
    const doctor = useAuthStore.getState().user;
    if (!doctor) throw new Error('Not signed in.');
    set({ submitting: true, error: null });
    try {
      const updated = await assignRequestToNurse(requestId, doctor, nurseName);
      set((state) => ({
        requests: state.requests.map((r) => (r.id === requestId ? updated : r)),
        submitting: false,
        lastFetchedAt: Date.now(),
      }));
      return updated;
    } catch (err: unknown) {
      set({ submitting: false });
      throw err;
    }
  },

  submitNurseAssessment: async (requestId, findings) => {
    const nurse = useAuthStore.getState().user;
    if (!nurse) throw new Error('Not signed in.');
    set({ submitting: true, error: null });
    try {
      const res = await recordNurseCheckup(requestId, nurse, findings);
      set((state) => ({
        requests: state.requests.map((r) => (r.id === requestId ? res.request : r)),
        certificates: state.certificates.some((c) => c.id === res.certificate.id)
          ? state.certificates.map((c) => (c.id === res.certificate.id ? res.certificate : c))
          : [res.certificate, ...state.certificates],
        submitting: false,
        lastFetchedAt: Date.now(),
      }));
      return res;
    } catch (err: unknown) {
      set({ submitting: false });
      throw err;
    }
  },

  validateAndSign: async (requestId, validation) => {
    const doctor = useAuthStore.getState().user;
    if (!doctor) throw new Error('Not signed in.');
    set({ submitting: true, error: null });
    try {
      const res = await validateAndSignRequest(requestId, doctor, validation);
      set((state) => ({
        requests: state.requests.map((r) => (r.id === requestId ? res.request : r)),
        certificates: state.certificates.some((c) => c.id === res.certificate.id)
          ? state.certificates.map((c) => (c.id === res.certificate.id ? res.certificate : c))
          : [res.certificate, ...state.certificates],
        submitting: false,
        lastFetchedAt: Date.now(),
      }));
      return res;
    } catch (err: unknown) {
      set({ submitting: false });
      throw err;
    }
  },

  returnToNurse: async (requestId, notes) => {
    const doctor = useAuthStore.getState().user;
    if (!doctor) throw new Error('Not signed in.');
    set({ submitting: true, error: null });
    try {
      const updated = await returnRequestToNurse(requestId, doctor, notes);
      set((state) => ({
        requests: state.requests.map((r) => (r.id === requestId ? updated : r)),
        submitting: false,
        lastFetchedAt: Date.now(),
      }));
      return updated;
    } catch (err: unknown) {
      set({ submitting: false });
      throw err;
    }
  },

  postAnnouncement: async (title, message) => {
    set({ submitting: true, error: null });
    try {
      const created = await createAnnouncement(title, message, 'info');
      set((state) => ({
        announcements: [created, ...state.announcements],
        submitting: false,
      }));
      return created;
    } catch (err: unknown) {
      set({ submitting: false });
      throw err;
    }
  },

  revokeCert: async (certId) => {
    set({ submitting: true, error: null });
    try {
      const updated = await revokeCertificate(certId);
      set((state) => ({
        certificates: state.certificates.map((c) => (c.id === certId ? updated : c)),
        submitting: false,
      }));
      return updated;
    } catch (err: unknown) {
      set({ submitting: false });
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
