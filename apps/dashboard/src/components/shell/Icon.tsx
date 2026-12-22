import type { Tab } from "../../lib/route.ts";

const PATHS: Record<Tab, string> = {
  issues: "M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2ZM8 5v3.5M8 10.9v.1",
  runs: "M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2ZM6.7 5.6v4.8L10.5 8Z",
  brief: "M3.5 2.5h9v11h-9ZM6 5.5h4M6 8h4M6 10.5h2.5",
};

export function Icon({ name }: Readonly<{ name: Tab }>) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={PATHS[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
