import { create } from 'zustand';

export type ConfirmTone = 'primary' | 'danger' | 'warning' | 'success';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

interface ConfirmState {
  current: ConfirmOptions | null;
  openConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;
}

export const useConfirmStore = create<ConfirmState>((set) => ({
  current: null,
  openConfirm: (options) => set({ current: options }),
  closeConfirm: () => set({ current: null }),
}));
