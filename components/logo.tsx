/** Crowd Dx mark: three figures of rising height, a crowd that is also a bar chart. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill="#1D1A2B" />
      <g fill="#A9A5BF">
        <circle cx="16" cy="33" r="4.5" />
        <rect x="11.5" y="40" width="9" height="12" rx="4.5" />
        <circle cx="32" cy="25" r="4.5" />
        <rect x="27.5" y="32" width="9" height="20" rx="4.5" />
      </g>
      <g fill="#5B7DFF">
        <circle cx="48" cy="15" r="4.5" />
        <rect x="43.5" y="22" width="9" height="30" rx="4.5" />
      </g>
    </svg>
  );
}
