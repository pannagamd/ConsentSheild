import styles from "./Spinner.module.css";

export interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  decorative?: boolean;
}

export function Spinner({
  size = "md",
  label = "Loading",
  decorative = false,
}: SpinnerProps) {
  return (
    <span
      className={styles.wrapper}
      role={decorative ? undefined : "status"}
      aria-live={decorative ? undefined : "polite"}
      aria-hidden={decorative || undefined}
    >
      <span className={`${styles.spinner} ${styles[size]}`} aria-hidden="true" />
      {decorative ? null : <span className={styles.label}>{label}</span>}
    </span>
  );
}
