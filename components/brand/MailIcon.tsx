/** メルマガの封筒。色は currentColor に従う。 */
export function MailIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="4.5" width="20" height="15" rx="2" />
      <path d="m3 6.5 9 7 9-7" />
    </svg>
  );
}
