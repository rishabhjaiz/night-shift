import styles from "./BigNumber.module.css";
import { Card } from "./Card.tsx";
import { Arrow } from "./LinkButton.tsx";

type Props = Readonly<{
  title: string;
  value: string;
  /** The less important end of the value, such as the cents. */
  small?: string;
  foot: string;
  /** Where the arrow leads, and what that is called. Without it there is no arrow. */
  link?: { href: string; label: string };
  /** Red, because someone has to do something. */
  alert?: boolean;
}>;

export function BigNumber({ title, value, small, foot, link, alert = false }: Props) {
  return (
    <Card>
      <div className={styles.top}>
        <div>
          <h2>{title}</h2>
          <p className={styles.value} data-alert={alert}>
            {value}
            {small && <span>{small}</span>}
          </p>
        </div>
        {link && <Arrow {...link} />}
      </div>
      <p className={styles.foot}>{foot}</p>
    </Card>
  );
}
