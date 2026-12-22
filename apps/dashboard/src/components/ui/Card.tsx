import type { ComponentProps } from "react";
import styles from "./Card.module.css";

/** The white sheet that groups one topic. */
export function Card({ className = "", ...rest }: Readonly<ComponentProps<"section">>) {
  return <section className={`${styles.card} ${className}`} {...rest} />;
}
