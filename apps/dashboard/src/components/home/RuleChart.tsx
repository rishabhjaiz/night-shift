import type { OpenRule } from "@nocturnal-workers/contract";
import { capitalize, count } from "../../lib/format.ts";
import { issueCount, shortRule, titleOfRule } from "../../lib/issues.ts";
import { ruleBars } from "../../lib/overview.ts";
import { address } from "../../lib/route.ts";
import { Card } from "../ui/Card.tsx";
import { LinkButton } from "../ui/LinkButton.tsx";
import styles from "./RuleChart.module.css";

const MOST = 10;

/** One bar for each rule. The dark one is what the crew starts with next. */
export function RuleChart({ rules }: Readonly<{ rules: OpenRule[] }>) {
  const { bars, average } = ruleBars(rules, MOST);
  const [next] = rules;
  const highest = bars[0]?.issues ?? 1;
  return (
    <Card
      title="Open issues by rule"
      action={
        <LinkButton href={address("issues")}>{`All ${count(rules.length, "rule")}`}</LinkButton>
      }
    >
      <div className={styles.top}>
        <p className={styles.total}>
          {issueCount(rules)} <span>match your filters</span>
        </p>
        <p className={styles.legend}>
          <i className={styles.fill} data-next="true" /> Next for the crew{" "}
          <i className={styles.fill} /> Waiting
          <b className={styles.pill}>Average {Math.round(average)}</b>
        </p>
      </div>
      <ol className={styles.bars}>
        {bars.map(({ rule, issues, share }) => (
          <li key={rule.key}>
            <a
              href={address("issues", rule.key)}
              aria-label={`${titleOfRule(rule)}: ${count(issues, "issue")}`}
            >
              <b>{issues}</b>
              <i
                className={`${styles.fill} ${styles.bar}`}
                data-next={rule === next}
                style={{ height: `${share * 78}%` }}
              />
              <span className={styles.code}>{shortRule(rule.key).replace(/Check$/, "")}</span>
              <span className={styles.tip} style={{ bottom: `calc(${share * 78}% + 54px)` }}>
                <strong>{titleOfRule(rule)}</strong>
                {`${shortRule(rule.key)}. ${capitalize(rule.severity.toLowerCase())}. ${count(issues, "issue")} in ${count(rule.files.length, "file")}`}
              </span>
            </a>
          </li>
        ))}
        {bars.length > 1 && (
          <li
            className={styles.average}
            aria-hidden="true"
            style={{ bottom: `calc(26px + (100% - 26px) * ${(average / highest) * 0.78})` }}
          />
        )}
      </ol>
    </Card>
  );
}
