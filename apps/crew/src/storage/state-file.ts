import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { NightState } from "../domain/night.ts";

/** Saved after every change, in one move, so a crash leaves the old or the new state but never half. */
export class StateFile {
  readonly value: NightState;
  private readonly file: string;

  constructor(file: string, initial?: NightState) {
    this.file = file;
    this.value = initial ?? (JSON.parse(readFileSync(file, "utf8")) as NightState);
    if (initial) {
      if (existsSync(file)) throw new Error(`${file} exists already`);
      this.save();
    }
  }

  save(): void {
    writeFileSync(`${this.file}.tmp`, `${JSON.stringify(this.value, null, 2)}\n`);
    renameSync(`${this.file}.tmp`, this.file);
  }

  update(change: (state: NightState) => void): void {
    change(this.value);
    this.save();
  }
}
