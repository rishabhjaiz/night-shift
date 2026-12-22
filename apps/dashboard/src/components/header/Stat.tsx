import styles from "./Stat.module.css";

type Props = Readonly<{
  name: string;
  value: string | number;
  note?: string;
  /** How much of a limit is used, from 0 to 1. Without it there is no meter. */
  share?: number;
  /** Red, because someone has to do something. */
  alert?: boolean;
}>;

export function Stat({ name, value, note, share, alert = false }: Props) {
  return (
    <div className={styles.stat}>
      <dt>{name}</dt>
      <dd data-alert={alert}>
        {value} {note && <small>{note}</small>}
      </dd>
      {share !== undefined && (
        <div className={styles.meter}>
          <i style={{ width: `${Math.min(100, share * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
