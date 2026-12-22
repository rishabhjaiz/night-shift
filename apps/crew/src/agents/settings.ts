export const MAX_TEXT = 20_000;

export const cut = (text: string): string =>
  text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}\n[cut]` : text;

/** Nothing but the prompt: no tools, no memory, no settings from elsewhere. */
export const PLAIN = {
  tools: [],
  skills: [],
  memory: false,
  learning: false,
  providerDefaults: false,
} as const;
