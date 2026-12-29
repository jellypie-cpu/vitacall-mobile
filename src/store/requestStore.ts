import { create } from 'zustand';
import {
  Announcement,
  CheckupRequest,
  CreateCheckupPayload,
  LocalNotification,
  MedicalCertificate,
} from '../types/models';
import {
  assignRequestToNurse,
  cancelCheckupRequest,
  createAnnouncement,
  createCheckupRequest,
  fetchAnnouncements,
  fetchCertificates,
  fetchCheckupRequests,
  fetchNotificationsForUser,
  markNotificationRead,
  recordNurseCheckup,
  returnRequestToNurse,
  revokeCertificate,
  updateNurseVisitStatus,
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
  notifications: LocalNotification[];
  loading: boolean;
  submitting: boolean;
  error: string | null;
  lastFetchedAt: number | null;
  lastFetchDurationMs: number | null;
  cacheHitCount: number;
  fetchDashboardData: (forceRefresh?: boolean) => Promise<void>;
  submitCheckup: (payload: CreateCheckupPayload) => Promise<CheckupRequest>;
  cancelRequest: (requestId: string, reason?: string) => Promise<CheckupRequest>;
  assignNurse: (requestId: string, nurse: { id: string; name: string }) => Promise<CheckupRequest>;
  setVisitStatus: (
    requestId: string,
    nextStatus: 'en_route' | 'in_progress'
  ) => Promise<CheckupRequest>;
  submitNurseAssessment: (
    requestId: string,
    findings: {
      bloodPressure: string;
      temperature: string;
      pulseRate: string;
      observations: string;
      notes?: string;
    }
  ) => Promise<{ request: CheckupRequest; certificate: MedicalCertificate }>;
  validateAndSign: (
    requestId: string,
    validation: {
      diagnosis: string;
      prescribedMedication: string;
      recommendations?: string;
      excusedDates: string;
      validUntil?: string;
    }
  ) => Promise<{ request: CheckupRequest; certificate: MedicalCertificate }>;
  returnToNurse: (requestId: string, notes: string) => Promise<CheckupRequest>;
  postAnnouncement: (title: string, message: string) => Promise<Announcement>;
  revokeCert: (certId: string) => Promise<MedicalCertificate>;
  dismissNotification: (notificationId: string) => Promise<void>;
  reset: () => void;
}

export const useRequestStore = create<RequestState>((set, get) => ({
  requests: [],
  certificates: [],
  announcements: [],
  notifications: [],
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
      const [requests, certificates, announcements, notifications] = await Promise.all([
        fetchCheckupRequests(user.id, user.role),
        fetchCertificates(user.id, user.role),
        fetchAnnouncements().catch(() => [] as Announcement[]),
        fetchNotificationsForUser(user).catch(() => [] as LocalNotification[]),
      ]);
      set({
        requests,
        certificates,
        announcements,
        notifications,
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

  cancelRequest: async (requestId, reason) => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('Not signed in.');
    set({ submitting: true, error: null });
    try {
      const updated = await cancelCheckupRequest(requestId, user, reason);
      set((state) => ({
        requests:
          user.role === 'requester'
            ? state.requests.map((r) => (r.id === requestId ? updated : r))
            : state.requests.filter((r) => r.id !== requestId),
        submitting: false,
        lastFetchedAt: Date.now(),
      }));
      return updated;
    } catch (err: unknown) {
      set({ submitting: false });
      throw err;
    }
  },

  assignNurse: async (requestId, nurse) => {
    const doctor = useAuthStore.getState().user;
    if (!doctor) throw new Error('Not signed in.');
    set({ submitting: true, error: null });
    try {
      const updated = await assignRequestToNurse(requestId, doctor, nurse);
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

  setVisitStatus: async (requestId, nextStatus) => {
    const nurse = useAuthStore.getState().user;
    if (!nurse) throw new Error('Not signed in.');
    set({ submitting: true, error: null });
    try {
      const updated = await updateNurseVisitStatus(requestId, nurse, nextStatus);
      if (nextStatus === 'en_route') {
        useAuthStore.setState((s) =>
          s.user ? { user: { ...s.user, availabilityStatus: 'dispatched' } } : s
        );
      }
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
      useAuthStore.setState((s) =>
        s.user && s.user.availabilityStatus === 'dispatched'
          ? { user: { ...s.user, availabilityStatus: 'available' } }
          : s
      );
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

  dismissNotification: async (notificationId) => {
    await markNotificationRead(notificationId);
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== notificationId),
    }));
  },

  reset: () =>
    set({
      requests: [],
      certificates: [],
      announcements: [],
      notifications: [],
      loading: false,
      submitting: false,
      error: null,
      lastFetchedAt: null,
      lastFetchDurationMs: null,
      cacheHitCount: 0,
    }),
}));
