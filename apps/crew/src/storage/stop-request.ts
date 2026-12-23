import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const fileIn = (runDir: string): string => join(runDir, "stop-asked");

/** Another program asks the night to end. A file, so that it also counts after a crash. */
export const askToStop = (runDir: string): void => writeFileSync(fileIn(runDir), "");

export const stopAsked = (runDir: string): boolean => existsSync(fileIn(runDir));
