import { Link } from "react-router";
import type { LinkProps } from "react-router";
import styles from "./Button.module.css";

type ButtonLinkProps = LinkProps & {
  variant?: "primary" | "secondary" | "ghost";
};

// Looks like a Button, but goes to another page
export default function ButtonLink({
  variant = "primary",
  className = "",
  ...linkProps
}: ButtonLinkProps) {
  return <Link {...linkProps} className={`${styles.button} ${styles[variant]} ${className}`} />;
}
