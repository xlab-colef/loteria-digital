import { useId } from "react";

interface MitlaFretProps {
  className?: string;
}

/**
 * Cenefa geométrica multicolor inspirada en las grecas escalonadas de Mitla
 * y los pigmentos naturales de los textiles zapotecos.
 */
export function MitlaFret({ className = "" }: MitlaFretProps) {
  const patternId = useId();

  return (
    <svg
      aria-hidden="true"
      className={`mitla-fret ${className}`.trim()}
      viewBox="0 0 320 16"
      preserveAspectRatio="none"
    >
      <pattern
        id={patternId}
        width="64"
        height="16"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 14 H6 V8 H12 V2 H20 V8 H26 V14 H32"
          fill="none"
          stroke="#9E1B3B"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        <rect x="14" y="10" width="4" height="4" fill="#E09F2D" />
        <path
          d="M32 14 H38 V8 H44 V2 H52 V8 H58 V14 H64"
          fill="none"
          stroke="#1B3B5F"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        <rect x="46" y="10" width="4" height="4" fill="#2D6A4F" />
      </pattern>
      <rect width="320" height="16" fill={`url(#${patternId})`} />
    </svg>
  );
}
