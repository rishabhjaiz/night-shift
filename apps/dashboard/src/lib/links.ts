export const sonarIssue = (project: string, key: string): string =>
  `https://sonarcloud.io/project/issues?${new URLSearchParams({ id: project, open: key })}`;

/** Addresses from saved files are checked before anyone can click them. */
export const isWebAddress = (url: string): boolean => url.startsWith("https://");
