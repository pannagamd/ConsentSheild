import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Card.module.css";

export type CardTone = "surface" | "subtle" | "verified" | "warn";
export type CardPadding = "sm" | "md" | "lg";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tone?: CardTone;
  padding?: CardPadding;
}

export function Card({
  children,
  tone = "surface",
  padding = "md",
  className = "",
  ...rest
}: CardProps) {
  const padClass =
    padding === "sm"
      ? styles.padSm
      : padding === "lg"
        ? styles.padLg
        : styles.padMd;

  const toneClass = tone === "surface" ? "" : styles[tone];

  return (
    <div
      className={[styles.card, padClass, toneClass, className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
