import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useMedia } from "../../hooks/useMedia.ts";
import { useRustle } from "../../hooks/useRustle.ts";
import { ease } from "../../lib/bend.ts";
import styles from "./Broadsheet.module.css";
import { Leaf, type LeafHandle } from "./Leaf.tsx";

/** Windows that show two pages side by side. The style sheets say the same. */
export const WIDE = "(min-width: 900px)";
const TURN_MS = 1050;
const UNFOLD_MS = 1000;
/** A hand moved less than this is a click. */
const CLICK_PX = 6;
const SWIPE_PX = 48;

type Props = Readonly<{
  /** An even number of them. */
  pages: ReactNode[];
  /** Counted from 0. */
  first: number;
  /** Where the reader goes from here. */
  exit: ReactNode;
  onPage: (page: number) => void;
}>;

/** A page on its way. Places count turned leaves, or pages when only one fits on the screen. */
interface Turn {
  to: number;
  scrolled: number;
  held: boolean;
}

/** A newspaper on a desk. It opens, and its pages turn by click, by hand, by key and by swipe. */
export function Broadsheet({ pages, first, exit, onPage }: Props) {
  const wide = useMedia(WIDE);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const { on, toggle, play } = useRustle();
  const [page, setPage] = useState(first);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [fold, setFold] = useState<"folded" | "opening" | "open">(first === 0 ? "folded" : "open");
  const book = useRef<HTMLDivElement>(null);
  const leaf = useRef<LeafHandle>(null);
  const progress = useRef(0);
  const frame = useRef(0);
  const hand = useRef<{ x: number; y: number } | null>(null);
  const pulling = useRef(false);
  const waiting = useRef<number | null>(null);

  const last = wide ? pages.length / 2 : pages.length - 1;
  const at = wide ? Math.ceil(page / 2) : page;
  const right = (place: number) => (wide ? pages[2 * place] : pages[place]);
  const left = (place: number) => (wide ? pages[2 * place - 1] : undefined);
  const folded = wide && !still && fold !== "open";

  /** Moves the page in the hand, its shadow, and the paper, which is half as wide when closed. */
  const show = useCallback(
    (value: number, low: number, high: number) => {
      progress.current = value;
      leaf.current?.show(value);
      const middle = (place: number) => {
        if (place === 0) return -0.5;
        return place === last ? 0.5 : 0;
      };
      const shift = middle(low) + (middle(high) - middle(low)) * value;
      book.current?.style.setProperty("--shift", String(shift));
      book.current?.style.setProperty(
        "--right-shade",
        String(low === high ? 0 : (1 - value) * 0.55),
      );
      book.current?.style.setProperty("--left-shade", String(low === high ? 0 : value ** 3 * 0.5));
    },
    [last],
  );

  const finish = useCallback(
    (place: number) => {
      setTurn(null);
      const next = wide ? Math.max(0, 2 * place - 1) : place;
      setPage(next);
      onPage(next);
      if (!wide) scrollTo(0, 0);
    },
    [wide, onPage],
  );

  /** Lets the page go. It falls to the left (1) or to the right (0). */
  const release = useCallback(
    (goal: 0 | 1, low: number, high: number) => {
      const from = progress.current;
      const lasts = TURN_MS * Math.max(0.35, Math.abs(goal - from));
      const start = performance.now();
      cancelAnimationFrame(frame.current);
      const step = (now: number) => {
        const part = Math.min(1, Math.max(0, (now - start) / lasts));
        // From the hand it goes on without a stop. From rest it starts slowly.
        const eased = from === 0 || from === 1 ? ease(part) : 1 - (1 - part) ** 2;
        show(from + (goal - from) * eased, low, high);
        if (part < 1) frame.current = requestAnimationFrame(step);
        else finish(goal === 1 ? high : low);
      };
      frame.current = requestAnimationFrame(step);
    },
    [show, finish],
  );

  const unfold = useCallback(() => {
    if (fold !== "folded") return;
    play(1.2);
    setFold("opening");
    setTimeout(() => setFold("open"), UNFOLD_MS);
  }, [fold, play]);

  const go = useCallback(
    (to: number, held = false) => {
      if (folded) return unfold();
      if (turn) {
        if (turn.held) return;
        // A fast reader does not wait: this page lands at once, and the next one goes.
        waiting.current = Math.abs(to - at) === 1 ? turn.to + to - at : to;
        cancelAnimationFrame(frame.current);
        return finish(turn.to);
      }
      if (to === at || to < 0 || to > last) return;
      play(0.95);
      if (still) return finish(to);
      // On a phone the page in the hand is as high as the screen, wherever the reader has scrolled.
      const top = book.current?.getBoundingClientRect().top ?? 0;
      const scrolled = wide ? 0 : -top - (to > at ? 0 : scrollY);
      progress.current = to > at ? 0 : 1;
      setTurn({ to, scrolled, held });
    },
    [folded, unfold, turn, at, last, play, still, finish, wide],
  );

  // Before the first picture of the new state, or the page would jump for a moment.
  useLayoutEffect(() => {
    if (!turn) return show(0, at, at);
    const [low, high] = turn.to > at ? [at, turn.to] : [turn.to, at];
    show(progress.current, low, high);
    if (!wide && turn.to > at) scrollTo(0, 0);
    if (!turn.held) release(turn.to > at ? 1 : 0, low, high);
  }, [turn, at, wide, show, release]);

  useEffect(() => {
    const to = waiting.current;
    if (turn || to === null) return;
    waiting.current = null;
    go(to);
  }, [turn, go]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const places: Record<string, number> = {
        ArrowRight: at + 1,
        ArrowLeft: at - 1,
        Home: 0,
        End: last,
      };
      const to = places[event.key];
      if (to === undefined) return;
      event.preventDefault();
      go(to);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [at, last, go]);

  /** The outer margin of a page can be clicked, or taken and pulled over. */
  const edge = (to: number, name: string) => {
    const forward = to > at;
    const place = (event: PointerEvent): number => {
      const width = book.current?.offsetWidth ?? 1;
      const pulled = ((hand.current?.x ?? 0) - event.clientX) / (width * 0.92);
      return Math.min(0.99, Math.max(0.01, forward ? pulled : 1 + pulled));
    };
    const [low, high] = forward ? [at, to] : [to, at];
    return (
      <button
        type="button"
        className={styles.edge}
        data-side={forward ? "right" : "left"}
        aria-label={name}
        onPointerDown={(event) => {
          if (event.button !== 0 || turn) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          hand.current = { x: event.clientX, y: event.clientY };
          pulling.current = false;
        }}
        onPointerMove={(event) => {
          if (!hand.current) return;
          if (!pulling.current) {
            if (Math.abs(event.clientX - hand.current.x) < CLICK_PX || still) return;
            pulling.current = true;
            go(to, true);
          }
          show(place(event), low, high);
        }}
        onPointerUp={(event) => {
          if (hand.current && pulling.current) {
            const pulled = place(event);
            const over = forward ? pulled > 0.22 : pulled < 0.78;
            release(over === forward ? 1 : 0, low, high);
          }
          hand.current = null;
        }}
        onPointerCancel={() => {
          if (pulling.current) release(forward ? 0 : 1, low, high);
          hand.current = null;
        }}
        onClick={() => {
          // A click follows every pull, too.
          if (!pulling.current) go(to);
          pulling.current = false;
        }}
      />
    );
  };

  const low = turn ? Math.min(at, turn.to) : at;
  const high = turn ? Math.max(at, turn.to) : at;
  const under = { left: left(low), right: right(high) };
  const goal = turn?.to ?? at;
  const numbers = wide && goal > 0 && goal < last ? `Pages ${2 * goal} and ${2 * goal + 1}` : "";
  const number = wide ? Math.max(1, 2 * goal) : goal + 1;

  return (
    <div className={styles.desk}>
      <main
        className={styles.stage}
        onPointerDown={(event) => {
          if (!wide && event.isPrimary) {
            hand.current = { x: event.clientX, y: event.clientY };
          }
        }}
        onPointerUp={(event) => {
          if (wide || !hand.current) return;
          const across = event.clientX - hand.current.x;
          const down = event.clientY - hand.current.y;
          hand.current = null;
          if (Math.abs(across) < SWIPE_PX || Math.abs(across) < 2 * Math.abs(down)) return;
          go(across < 0 ? at + 1 : at - 1);
        }}
        onPointerCancel={() => {
          if (!wide) hand.current = null;
        }}
      >
        <div className={styles.book} ref={book} data-fold={folded ? fold : "open"}>
          {folded ? (
            <div className={styles.folded}>
              <div className={styles.flap} inert aria-hidden="true">
                <div>{under.right}</div>
              </div>
              <div className={styles.half} inert>
                {under.right}
              </div>
              <button type="button" onClick={unfold}>
                <span>Unfold the paper</span>
              </button>
            </div>
          ) : (
            <>
              {under.left && (
                <div className={styles.side} data-side="left">
                  {under.left}
                  <i />
                </div>
              )}
              {under.right && (
                <div className={styles.side} data-side="right">
                  {under.right}
                  <i />
                </div>
              )}
              {turn && (
                <div className={styles.hand}>
                  <Leaf
                    ref={leaf}
                    front={right(low)}
                    back={left(high) ?? <div className={styles.blank} />}
                    scrolled={turn.scrolled}
                  />
                </div>
              )}
              {wide && at > 0 && edge(at - 1, "Turn back a page")}
              {wide && at < last && edge(at + 1, "Turn the page")}
            </>
          )}
        </div>
      </main>
      <nav className={styles.bar} aria-label="Newspaper">
        {exit}
        <div className={styles.turns}>
          <button
            type="button"
            aria-label="Page back"
            disabled={at === 0 || folded}
            onClick={() => go(at - 1)}
          >
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <p aria-live="polite">{numbers || `Page ${number} of ${pages.length}`}</p>
          <button
            type="button"
            aria-label="Next page"
            disabled={at === last}
            onClick={() => go(at + 1)}
          >
            <ChevronRight size={20} strokeWidth={1.75} />
          </button>
        </div>
        <button type="button" aria-pressed={on} aria-label="Sound of paper" onClick={toggle}>
          {on ? <Volume2 size={19} strokeWidth={1.75} /> : <VolumeX size={19} strokeWidth={1.75} />}
          <span>{on ? "Sound on" : "Sound off"}</span>
        </button>
      </nav>
    </div>
  );
}
