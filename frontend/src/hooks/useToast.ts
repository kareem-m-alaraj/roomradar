import { createContext, useContext } from "react";
import type { ToastKind } from "../components/Toast";

type ToastContextValue = {
  showToast: (kind: ToastKind, message: string) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
