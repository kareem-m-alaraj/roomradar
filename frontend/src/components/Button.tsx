import type { ComponentProps } from "react";
import styles from "./Button.module.css";
import Spinner from "./Spinner";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  isLoading?: boolean;
};

export default function Button({
  variant = "primary",
  isLoading = false,
  type = "button",
  disabled,
  className = "",
  children,
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      {...buttonProps}
      type={type}
      disabled={disabled || isLoading}
      className={`${styles.button} ${styles[variant]} ${className}`}
    >
      {isLoading && <Spinner size={18} />}
      {children}
    </button>
  );
}
