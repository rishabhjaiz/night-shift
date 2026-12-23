import { type ReactNode, type Ref, useImperativeHandle, useRef } from "react";
import { bend } from "../../lib/bend.ts";
import styles from "./Leaf.module.css";

const STRIPS = 9;

export interface LeafHandle {
  /** 0 lies on the right, 1 on the left. */
  show: (progress: number) => void;
}

type Props = Readonly<{
  front: ReactNode;
  back: ReactNode;
  /** How far the page is scrolled up, in pixels. */
  scrolled: number;
  ref: Ref<LeafHandle>;
}>;

const shadow = (angle: number, strength: number) =>
  `rgb(24 18 10 / ${(strength * Math.sin((angle * Math.PI) / 180)).toFixed(3)})`;

/**
 * The page in the reader's hand. It is cut into upright strips that hang on each other, so that it
 * bends like paper instead of swinging like a door.
 */
export function Leaf({ front, back, scrolled, ref }: Props) {
  const strips = useRef<(HTMLDivElement | null)[]>([]);

  useImperativeHandle(ref, () => ({
    show(progress) {
      const angles = bend(progress, STRIPS);
      for (const [place, strip] of strips.current.entries()) {
        const angle = angles[place] ?? 0;
        const before = angles[place - 1] ?? angle;
        const after = angles[place + 1] ?? angle;
        if (!strip) continue;
        const turn = place === 0 ? angle : angle - before;
        strip.style.transform = `translateX(${place === 0 ? 0 : 100}%) rotateY(${-turn}deg)`;
        const [face, reverse] = strip.querySelectorAll<HTMLElement>(":scope > div > i");
        const shade = (strength: number, side: string) =>
          `linear-gradient(to ${side}, ${shadow((before + angle) / 2, strength)}, ${shadow((angle + after) / 2, strength)})`;
        if (face) face.style.backgroundImage = shade(0.3, "right");
        if (reverse) reverse.style.backgroundImage = shade(0.5, "left");
      }
    },
  }));

  const strip = (place: number): ReactNode =>
    place < STRIPS && (
      <div
        className={styles.strip}
        ref={(element) => {
          strips.current[place] = element;
        }}
      >
        <div className={styles.face}>
          <div style={{ left: `${-100 * place}%`, top: -scrolled }}>{front}</div>
          <i />
        </div>
        <div className={`${styles.face} ${styles.reverse}`}>
          <div style={{ right: `${-100 * place}%`, top: -scrolled }}>{back}</div>
          <i />
        </div>
        {strip(place + 1)}
      </div>
    );

  return (
    <div className={styles.leaf} style={{ "--strips": STRIPS }} inert aria-hidden="true">
      {strip(0)}
    </div>
  );
}
