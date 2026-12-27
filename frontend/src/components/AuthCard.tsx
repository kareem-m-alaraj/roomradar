import type { FormEvent, ReactNode } from "react";
import styles from "./AuthCard.module.css";
import Card from "./Card";

type AuthCardProps = {
  title: string;
  intro: ReactNode;
  footer?: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode; // the fields and the submit button
};

// The card around the sign-in, sign-up and password forms
export default function AuthCard({ title, intro, footer, onSubmit, children }: AuthCardProps) {
  return (
    <Card className={styles.card}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.intro}>{intro}</p>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {children}
      </form>
      {footer && <p className={styles.footer}>{footer}</p>}
    </Card>
  );
}
