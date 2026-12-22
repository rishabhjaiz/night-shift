import { readSettings } from "../../lib/settings.ts";
import { Card } from "../ui/Card.tsx";
import styles from "./RunSettings.module.css";

/** The settings this run used, which may differ from today's file. */
export function RunSettings({ text }: Readonly<{ text: string }>) {
  return (
    <Card className={styles.settings}>
      <h2>tonight.yml</h2>
      <p>The settings this run used</p>
      <div className={styles.yaml}>
        {readSettings(text).map((lines) => (
          <div key={lines[0]?.id}>
            {lines.map(({ id, indent, key, value, meansAll }) => (
              <p key={id} style={{ paddingLeft: `${indent + 2}ch` }}>
                {key !== null && <b>{key}:</b>} {value}
                {meansAll && <span> # all</span>}
              </p>
            ))}
          </div>
        ))}
      </div>
    </Card>
  );
}
