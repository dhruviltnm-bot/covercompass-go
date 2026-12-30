import { createContext, useContext, type ReactNode } from "react";

export type ShowToast = (message: ReactNode) => void;

export const ToastContext = createContext<ShowToast | null>(null);

/** Shows a short confirmation toast (components/Toast.tsx). */
export function useToast(): ShowToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
