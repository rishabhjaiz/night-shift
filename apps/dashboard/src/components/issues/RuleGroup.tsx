import type { OpenFile, OpenRule } from "@nocturnal-workers/contract";
import { ChevronDown, FileCode2, Hand } from "lucide-react";
import { useEffect, useRef } from "react";
import { capitalize, count } from "../../lib/format.ts";
import { issuesIn, shortRule, splitPath, titleOfRule } from "../../lib/issues.ts";
import { sonarIssue } from "../../lib/links.ts";
import { stateOf } from "../../lib/outcomes.ts";
import { address } from "../../lib/route.ts";
import { Pill } from "../ui/Pill.tsx";
import styles from "./RuleGroup.module.css";

type Props = Readonly<{
  rule: OpenRule;
  project: string;
  isOpen: boolean;
  /** The address names this rule. */
  isPicked: boolean;
}>;

/** One rule. Open, it shows every file where SonarQube found it. */
export function RuleGroup({ rule, project, isOpen, isPicked }: Props) {
  const { key, severity, risky, batches, files } = rule;
  const language = key.slice(0, key.indexOf(":"));
  const place = useRef<HTMLElement>(null);
  useEffect(() => {
    const top = place.current?.getBoundingClientRect().top ?? 0;
    // A rule that was opened from the dashboard may be far down.
    if (isPicked && (top < 0 || top > innerHeight / 2)) place.current?.scrollIntoView();
  }, [isPicked]);
  return (
    <section ref={place} className={styles.group}>
      <h2>
        <a
          href={isOpen ? address("issues") : address("issues", key)}
          aria-expanded={isOpen}
          className={styles.head}
        >
          <b className={styles.count}>{issuesIn(files)}</b>
          <span className={styles.title}>
            {titleOfRule(rule)}
            <small>
              {`${shortRule(key)}, ${language}. ${capitalize(severity.toLowerCase())}. ${count(files.length, "file")}, ${count(batches, "batch", "batches")}`}
            </small>
          </span>
          {risky && (
            <span className={styles.risky}>
              <Hand size={14} /> You merge
            </span>
          )}
          <ChevronDown className={styles.chevron} size={18} />
        </a>
      </h2>
      {isOpen && (
        <ul className={styles.files}>
          {files.map((file) => (
            <File key={file.path} file={file} project={project} />
          ))}
        </ul>
      )}
    </section>
  );
}

function File({ file, project }: Readonly<{ file: OpenFile; project: string }>) {
  const { path, issues, last } = file;
  const { folder, file: name } = splitPath(path);
  return (
    <li>
      <FileCode2 size={17} strokeWidth={1.5} />
      <div>
        <p className={styles.name}>{name}</p>
        <p className={styles.folder}>{folder}</p>
      </div>
      <p className={styles.lines}>
        {issues.map(({ key, line, message }) => (
          <a
            key={key}
            href={sonarIssue(project, key)}
            target="_blank"
            rel="noreferrer"
            title={message}
          >
            {line === null ? "Whole file" : `Line ${line}`}
          </a>
        ))}
      </p>
      {last && (
        <a className={styles.last} href={address("runs", last.run)} title="Show the run">
          <Pill
            text={stateOf(last.outcome, last.running)[0]}
            tone={stateOf(last.outcome, last.running)[1]}
          />
        </a>
      )}
    </li>
  );
}
