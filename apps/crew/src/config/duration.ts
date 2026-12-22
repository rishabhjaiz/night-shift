export function durationMs(text: string): number {
  const minutes = Number.parseInt(text, 10) * (text.endsWith("h") ? 60 : 1);
  return minutes * 60_000;
}

export function durationText(ms: number): string {
  const minutes = ms / 60_000;
  return minutes % 60 === 0 ? `${minutes / 60}h` : `${minutes}m`;
}
