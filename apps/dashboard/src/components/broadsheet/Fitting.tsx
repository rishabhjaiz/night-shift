import { type ReactNode, useLayoutEffect, useRef } from "react";
import { biggestFit } from "../../lib/edition.ts";
import styles from "./pages.module.css";

/** Leaves a little space, since letters are rounded in another way when the window changes. */
const SPARE = 0.985;

type Props = Readonly<{ pages: ReactNode[]; onSizes: (sizes: number[]) => void }>;

/**
 * Lays all pages out once where nobody sees them, and finds the biggest type with which each one is
 * full but not too full. A night can have two jobs or two hundred.
 */
export function Fitting({ pages, onSizes }: Props) {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let gone = false;
    const measure = () => {
      if (gone) return;
      const bodies = place.current?.querySelectorAll<HTMLElement>(`.${styles.body}`) ?? [];
      onSizes(
        Array.from(bodies, (body) =>
          biggestFit((size) => {
            body.style.setProperty("--size", String(size));
            const end = body.lastElementChild?.getBoundingClientRect().bottom ?? 0;
            return end - body.getBoundingClientRect().top <= body.clientHeight * SPARE;
          }),
        ),
      );
    };
    // Letters of another font have another width.
    const fonts = ["16px 'Newsreader Variable'", "16px 'UnifrakturMaguntia'"];
    void Promise.allSettled(fonts.map((font) => document.fonts.load(font))).then(measure);
    return () => {
      gone = true;
    };
  }, [onSizes]);
  return (
    <div className={styles.fitting} ref={place} inert aria-hidden="true">
      {pages}
    </div>
  );
}
