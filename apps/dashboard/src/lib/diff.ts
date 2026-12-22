export interface DiffLine {
  /** Its place in the diff, which never changes. */
  id: number;
  kind: "in" | "out" | "at" | "same";
  text: string;
}

const KINDS: Record<string, DiffLine["kind"]> = { "+": "in", "-": "out", "@": "at" };

/** The lines a person reads, without git's own headers. */
export function readDiff(diff: string): DiffLine[] {
  return diff
    .split("\n")
    .map((text, id): DiffLine => ({ id, kind: KINDS[text.charAt(0)] ?? "same", text }))
    .filter(({ text }) => text && !/^(?:diff|index|---|\+\+\+)(?: |$)/.test(text));
}
