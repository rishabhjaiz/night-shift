export interface ChangedFile {
  path: string;
  /** Git's letter: A added, M modified, D deleted, T type changed. */
  status: string;
  oldMode: string;
  newMode: string;
  /** Null for a binary file. */
  added: number | null;
  removed: number | null;
}

export interface Change {
  files: ChangedFile[];
  diff: string;
}

export function isPlainFile(file: ChangedFile): boolean {
  return file.newMode === "100644" || file.newMode === "100755" || file.status === "D";
}
