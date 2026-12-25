import { useEffect } from "react";
import { TOAST_SECONDS } from "../config";
import Icon from "./Icon";
import type { IconName } from "./Icon";
import styles from "./Toast.module.css";

export type ToastKind = "success" | "error" | "info";

type ToastProps = {
  kind: ToastKind;
  message: string;
  onClose: () => void;
};

const TOAST_ICONS: Record<ToastKind, IconName> = {
  success: "check",
  error: "alert",
  info: "info",
};

export default function Toast({ kind, message, onClose }: ToastProps) {
  useEffect(() => {
    const timerId = setTimeout(onClose, TOAST_SECONDS * 1000);
    return () => clearTimeout(timerId);
  }, [onClose]);

  return (
    <div className={`${styles.toast} ${styles[kind]}`}>
      <Icon name={TOAST_ICONS[kind]} />
      <p>{message}</p>
      <button type="button" className={styles.close} aria-label="Close message" onClick={onClose}>
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
