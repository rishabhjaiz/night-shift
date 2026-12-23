/** How much further the free edge of a page is than its spine, in degrees. */
const CURL = 58;

/**
 * The angle of every strip of a page that is being turned, from the spine to the free edge. 0 lies
 * on the right, 180 on the left. The free edge is lifted first and falls last, as paper does.
 */
export function bend(progress: number, strips: number): number[] {
  const turned = Math.min(1, Math.max(0, progress));
  const lead = CURL * Math.sin(2 * Math.PI * turned);
  return Array.from({ length: strips }, (_, strip) => {
    const out = strips > 1 ? strip / (strips - 1) : 0;
    return Math.min(180, Math.max(0, 180 * turned + lead * (out - 0.35)));
  });
}

/** Slow at both ends, for a hand that takes a page and lays it down. */
export const ease = (part: number): number =>
  part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2;
