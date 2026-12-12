type Props = { className?: string };

/** The three signal arcs from the Tapzypk logo. */
export function SignalArcs({ className }: Props) {
  return (
    <svg className={className} viewBox="498 363 126 160" fill="none" stroke="currentColor" strokeWidth="20" strokeLinecap="round" aria-hidden="true">
      <path d="M511 450Q536 462 537 493" />
      <path d="M530 411Q572 436 573 501" />
      <path d="M548 376Q611 420 609 509" />
    </svg>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const CheckIcon = ({ className }: Props) => (
  <svg className={className} viewBox="0 0 24 24" {...stroke} strokeWidth={2.5} aria-hidden="true">
    <path d="M5 12.5 10 17.5 19.5 7" />
  </svg>
);

export const BagIcon = ({ className }: Props) => (
  <svg className={className} viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <path d="M5 8h14l1 12H4L5 8Z" />
    <path d="M9 10V7a3 3 0 0 1 6 0v3" />
  </svg>
);

export const MenuIcon = ({ className }: Props) => (
  <svg className={className} viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <path d="M4 8h16M4 16h16" />
  </svg>
);

export const CloseIcon = ({ className }: Props) => (
  <svg className={className} viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const ArrowIcon = ({ className }: Props) => (
  <svg className={className} viewBox="0 0 32 20" {...stroke} strokeWidth={3} aria-hidden="true">
    <path d="M2 10h27M21 2.500l8 7.500-8 7.500" />
  </svg>
);

export const StarIcon = ({ className }: Props) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.500l6.600-.9z" />
  </svg>
);
