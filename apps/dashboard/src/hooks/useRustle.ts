import { useCallback, useEffect, useRef, useState } from "react";
import { rustle } from "../lib/rustle.ts";

const KEY = "paper-sound";
const SOUNDS = 4;

/** The sound of paper. It is on until the reader turns it off, and the browser remembers that. */
export function useRustle(): { on: boolean; toggle: () => void; play: (seconds: number) => void } {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== "off");
  const player = useRef<AudioContext | null>(null);
  const played = useRef(0);

  useEffect(() => () => void player.current?.close(), []);

  const play = useCallback(
    (seconds: number) => {
      if (!on) return;
      // Browsers allow sound only after a click or a key, so the player is made that late.
      player.current ??= new AudioContext();
      const context = player.current;
      void context.resume();
      // Each turn sounds a bit different from the one before.
      played.current = (played.current % SOUNDS) + 1;
      const sound = rustle(context.sampleRate, seconds, 7919 * played.current);
      const buffer = context.createBuffer(1, sound.length, context.sampleRate);
      buffer.copyToChannel(sound, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const volume = context.createGain();
      volume.gain.value = 0.5;
      source.connect(volume).connect(context.destination);
      source.start();
    },
    [on],
  );

  const toggle = useCallback(() => {
    localStorage.setItem(KEY, on ? "off" : "on");
    setOn(!on);
  }, [on]);

  return { on, toggle, play };
}
