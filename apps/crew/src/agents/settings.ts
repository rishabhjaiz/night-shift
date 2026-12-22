export const MAX_TEXT = 20_000;

export const cut = (text: string, length = MAX_TEXT): string =>
  text.length > length ? `${text.slice(0, length)}\n[cut]` : text;

/** Several files as one text. Each gets the same share of the room. */
export function filesText(files: { path: string; content: string }[]): string {
  if (files.length === 1) return files[0]?.content ?? "";
  const share = Math.floor(MAX_TEXT / files.length);
  return files.map(({ path, content }) => `=== ${path} ===\n${cut(content, share)}`).join("\n\n");
}

/** Nothing but the prompt: no tools, no memory, no settings from elsewhere. */
export const PLAIN = {
  tools: [],
  skills: [],
  memory: false,
  learning: false,
  providerDefaults: false,
} as const;
