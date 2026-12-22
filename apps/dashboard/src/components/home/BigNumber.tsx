import { Card } from "../ui/Card.tsx";
import { Arrow } from "../ui/LinkButton.tsx";
import styles from "./BigNumber.module.css";

type Props = Readonly<{
  title: string;
  value: string;
  /** The less important end of the value, such as the cents. */
  small?: string;
  foot: string;
  href: string;
  /** Says where the arrow leads. */
  label: string;
}>;

export function BigNumber({ title, value, small, foot, href, label }: Props) {
  return (
    <Card>
      <div className={styles.top}>
        <div>
          <h2>{title}</h2>
          <p className={styles.value}>
            {value}
            {small && <span>{small}</span>}
          </p>
        </div>
        <Arrow href={href} label={label} />
      </div>
      <p className={styles.foot}>{foot}</p>
    </Card>
  );
}
