import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Toast from "../components/Toast";
import type { ToastKind } from "../components/Toast";
import { ToastContext } from "../hooks/useToast";
import styles from "./ToastContext.module.css";

type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
  close: () => void;
};

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const showToast = useCallback((kind: ToastKind, message: string) => {
    const id = nextId.current++;
    // Created once per toast, so a re-render doesn't restart the timer that closes it
    const close = () => setToasts((prev) => prev.filter((toast) => toast.id !== id));
    setToasts((prev) => [...prev, { id, kind, message, close }]);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext value={value}>
      {children}
      <div className={styles.toasts} aria-live="polite">
        {toasts.map((toast) => (
          <Toast key={toast.id} kind={toast.kind} message={toast.message} onClose={toast.close} />
        ))}
      </div>
    </ToastContext>
  );
}
