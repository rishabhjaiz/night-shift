/** An owl with a hard hat. The same drawing as `public/logo.svg`, but in the colours of the page. */
export function Logo({ size }: Readonly<{ size: number }>) {
  const dark = "var(--ink)";
  const light = "var(--side)";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill={dark} />
      <path d="M17 26a15 14 0 0 1 30 0Z" fill={light} />
      <path
        d="M29.5 9.5h5a1.5 1.5 0 0 1 1.5 1.5v8a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-8a1.5 1.5 0 0 1 1.5-1.5Z"
        fill={light}
        stroke={dark}
        strokeWidth="2"
      />
      <rect x="11" y="27.5" width="42" height="4.5" rx="2.25" fill={light} />
      <circle cx="22.5" cy="43" r="9" fill={light} />
      <circle cx="41.5" cy="43" r="9" fill={light} />
      <circle cx="24" cy="43" r="4" fill={dark} />
      <circle cx="40" cy="43" r="4" fill={dark} />
      <path d="M32 47.5l3.4 4.2L32 57l-3.4-5.3Z" fill={light} />
    </svg>
  );
}
