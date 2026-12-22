import styles from "./Dot.module.css";

/** A small mark in an agent's color. It always stands beside the name. */
export function Dot({ color }: Readonly<{ color: string }>) {
  return <i className={styles.dot} style={{ background: color }} />;
}
