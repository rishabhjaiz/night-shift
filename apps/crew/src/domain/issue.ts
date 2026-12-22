export const QUALITIES = ["SECURITY", "RELIABILITY", "MAINTAINABILITY"] as const;
export const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "INFO"] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface Issue {
  key: string;
  rule: string;
  path: string;
  line: number | null;
  message: string;
  severity: Severity;
}

export interface Rule {
  name: string;
  text: string;
}

export const ruleName = (rule: string): string => rule.slice(rule.indexOf(":") + 1);
