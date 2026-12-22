import { Check, CircleAlert, CircleDashed } from "lucide-react";
import type { Tone } from "../../lib/outcomes.ts";
import styles from "./Pill.module.css";

const ICONS = { good: Check, bad: CircleAlert, soft: CircleDashed };

/** How something ended. The icon and the fill say it, since the page has no colours. */
export function Pill({ text, tone }: Readonly<{ text: string; tone: Tone }>) {
  const Icon = ICONS[tone];
  return (
    <span className={styles.pill} data-tone={tone}>
      <Icon size={13} strokeWidth={2.25} />
      {text}
    </span>
  );
}
