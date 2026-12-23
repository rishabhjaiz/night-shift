const MINUTE = 60_000;

export const usd = (amount: number): string => `$${amount.toFixed(2)}`;

export const clock = (time: number | string): string =>
  new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** With seconds, for things that happen within a minute. */
export const exactClock = (time: number): string => new Date(time).toLocaleTimeString("en-GB");

export const day = (time: number): string =>
  new Date(time).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

export const longDate = (time: number): string =>
  new Date(time).toLocaleDateString("en-GB", {
    ...{ weekday: "long", day: "numeric", month: "long", year: "numeric" },
  });

export const shortDay = (time: number): string =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function duration(ms: number): string {
  if (ms < MINUTE) return `${Math.max(1, Math.round(ms / 1000))} s`;
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
}

export const count = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;

/** Cut at a space, so that no word is torn apart. */
export function shorten(text: string, length: number): string {
  if (text.length <= length) return text;
  const space = text.lastIndexOf(" ", length);
  return `${text.slice(0, space > 0 ? space : length)}…`;
}

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The first sentence, with a full stop if it had no end of its own. */
export function firstSentence(text: string): string {
  const sentence = /^.+?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;
  return !sentence || /[.!?…]$/.test(sentence) ? sentence : `${sentence}.`;
}
