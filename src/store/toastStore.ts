import { create } from 'zustand';

export type PopupTone = 'success' | 'info' | 'warning' | 'danger';

export interface PopupMessage {
  id: number;
  title: string;
  message?: string;
  tone: PopupTone;
}

interface ToastState {
  current: PopupMessage | null;
  showPopup: (title: string, message?: string, tone?: PopupTone, durationMs?: number) => void;
  hidePopup: () => void;
}

let dismissTimer: ReturnType<typeof setTimeout> | null = null;

export const useToastStore = create<ToastState>((set) => ({
  current: null,

  showPopup: (title, message, tone = 'success', durationMs = 3200) => {
    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
    const id = Date.now();
    set({ current: { id, title, message, tone } });
    dismissTimer = setTimeout(() => {
      set((state) => (state.current?.id === id ? { current: null } : state));
      dismissTimer = null;
    }, durationMs);
    if (typeof dismissTimer === 'object' && dismissTimer !== null && 'unref' in dismissTimer) {
      (dismissTimer as { unref: () => void }).unref();
    }
  },

  hidePopup: () => {
    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
    set({ current: null });
  },
}));
