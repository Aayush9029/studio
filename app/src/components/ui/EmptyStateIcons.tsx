import type { ReactNode } from "react";

interface IconProps {
  size?: number;
  className?: string;
}

function EmptyStateIcon({ size = 56, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.35}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function EmptyLibraryIcon(props: IconProps) {
  return (
    <EmptyStateIcon {...props}>
      <path d="M14 37H11a2 2 0 0 1-2-2V16a2 2 0 0 1 2-2h31a2 2 0 0 1 2 2v2" opacity=".27" />
      <path d="M19 43h-2a2 2 0 0 1-2-2V22a2 2 0 0 1 2-2h31a2 2 0 0 1 2 2v2" opacity=".48" />
      <rect x="21" y="26" width="34" height="24" rx="2.5" fill="currentColor" fillOpacity=".035" />
      <path d="m42 26 13 13V28.5a2.5 2.5 0 0 0-2.5-2.5Z" fill="var(--accent)" fillOpacity=".19" stroke="none" />
      <path d="m26 44 8-8 6 5 4-3 6 6" opacity=".62" />
      <circle cx="44" cy="33" r="1.5" fill="currentColor" opacity=".55" stroke="none" />
    </EmptyStateIcon>
  );
}

export function NoSearchMatchIcon(props: IconProps) {
  return (
    <EmptyStateIcon {...props}>
      <path d="M9 34V16a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v3" opacity=".25" />
      <path d="M22 42h-5a2 2 0 0 1-2-2V22a2 2 0 0 1 2-2h26a2 2 0 0 1 2 2v2" opacity=".38" />
      <circle cx="36.5" cy="36.5" r="11.5" fill="var(--accent)" fillOpacity=".09" />
      <path d="m45 45 8 8" />
      <path d="m31.5 41.5 10-10" opacity=".55" />
    </EmptyStateIcon>
  );
}

export function EmptyGenerateIcon(props: IconProps) {
  return (
    <EmptyStateIcon {...props}>
      <rect x="10" y="14" width="44" height="36" rx="3" fill="currentColor" fillOpacity=".035" />
      <path
        d="M15 42c9-1 10-11 19-10 6 1 8 6 15 5v8H15Z"
        fill="var(--accent)"
        fillOpacity=".13"
        stroke="none"
      />
      <path d="M15 42c9-1 10-11 19-10 6 1 8 6 15 5M19 35c4-2 6-6 10-7" opacity=".53" />
      <path d="M41 20c0 4 1 5 5 5-4 0-5 1-5 5 0-4-1-5-5-5 4 0 5-1 5-5Z" fill="var(--accent)" fillOpacity=".18" />
    </EmptyStateIcon>
  );
}

export function EmptyQueueIcon(props: IconProps) {
  return (
    <EmptyStateIcon {...props}>
      <path d="M20 18v-2a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v2" opacity=".28" />
      <path d="M16 25v-3a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v3" opacity=".46" />
      <path d="M13 34v-4a2 2 0 0 1 2-2h34a2 2 0 0 1 2 2v4" fill="currentColor" fillOpacity=".05" opacity=".72" />
      <path d="M11 36h13l3.5 5h9l3.5-5h13v10a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4Z" fill="var(--accent)" fillOpacity=".11" />
    </EmptyStateIcon>
  );
}
