"use client";

import type { SVGProps } from "react";

export function AmbulanceIcon({
  size = 40,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 72 52"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M5 35V14c0-2.2 1.8-4 4-4h37l11 10h7c2.2 0 4 1.8 4 4v11"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 35h63M17 35a7 7 0 1 0 14 0M50 35a7 7 0 1 0 14 0M38 10v17M9 27h49M45 18h8v7h-8z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M21 14v10M16 19h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
