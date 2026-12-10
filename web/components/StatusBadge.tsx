import type { ReactNode } from "react";
import styles from "./StatusBadge.module.css";

export type StatusTone = "neutral" | "verified" | "warning" | "error";

export interface StatusBadgeProps {
  tone?: StatusTone;
  children: ReactNode;
  className?: string;
}

export function StatusBadge({
  tone = "neutral",
  children,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={[styles.badge, styles[tone], className]
        .filter(Boolean)
        .join(" ")}
    >
      <span className={styles.dot} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
