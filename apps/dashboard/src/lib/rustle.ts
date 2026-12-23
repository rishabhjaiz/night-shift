/** Repeatable noise between -1 and 1. */
function noiseFrom(seed: number): () => number {
  let state = seed % 2_147_483_647 || 1;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return (state / 2_147_483_647) * 2 - 1;
  };
}

/**
 * The sound of a sheet of newsprint, made from noise, so no recording is needed: a swish that rises
 * and falls, small crackles on top, and a soft pat when the page lies down.
 */
export function rustle(rate: number, seconds: number, seed: number): Float32Array<ArrayBuffer> {
  const noise = noiseFrom(seed);
  const sound = new Float32Array(Math.round(rate * seconds));
  let slow = 0;
  let smooth = 0;
  let crackle = 0;
  let pat = 0;
  let loudest = 0;
  for (let place = 0; place < sound.length; place++) {
    const part = place / sound.length;
    const white = noise();
    // Two simple filters leave the band of paper, which gets brighter in the middle of the turn.
    const swell = Math.sin(Math.PI * part);
    smooth += (white - smooth) * (0.18 + 0.4 * swell);
    slow += (smooth - slow) * 0.07;
    const flutter = 0.65 + 0.35 * Math.sin(part * 46 + 3 * Math.sin(part * 17));
    // Now and then a fibre snaps. More often while the sheet bends the most.
    if (Math.abs(noise()) < (0.0022 * swell * 44_100) / rate)
      crackle = 0.5 + 0.5 * Math.abs(noise());
    crackle *= 1 - 260 / rate;
    if (part > 0.84) pat += (white - pat) * 0.03;
    const landing = part > 0.84 ? Math.exp(-(part - 0.84) * 42) * 2.4 : 0;
    const value =
      (smooth - slow) * swell ** 1.4 * flutter * 0.8 + white * crackle * 0.45 + pat * landing;
    // Both ends are silent, so that nothing clicks.
    sound[place] = value * Math.min(1, part * 40, (1 - part) * 25);
    loudest = Math.max(loudest, Math.abs(sound[place] ?? 0));
  }
  return loudest > 0 ? sound.map((value) => (value / loudest) * 0.7) : sound;
}
