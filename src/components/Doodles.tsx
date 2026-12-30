export function CrownDoodle({ className = "w-8 h-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M5 28L3 10L15 19L24 5L33 19L45 10L43 28H5Z"
        stroke="#C6F81A"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 32H41"
        stroke="#C6F81A"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BoltDoodle({ className = "w-7 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M22 2L5 26H19L14 46L31 21H17L22 2Z"
        fill="#C6F81A"
      />
    </svg>
  );
}

export function StarDoodle({
  className = "w-7 h-7",
  color = "#FFD23F",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M18 3L22.5 12.8L33 14.1L25.2 21.4L27.2 32L18 26.8L8.8 32L10.8 21.4L3 14.1L13.5 12.8L18 3Z"
        fill={color}
      />
    </svg>
  );
}

export function SquiggleDoodle({
  className = "w-24 h-6",
  color = "#6F3BFF",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 18C14 4 24 24 34 12C44 2 54 24 64 12C74 2 84 24 94 12C104 4 110 18 116 10"
        stroke={color}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LimeUnderline({ className = "w-full h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 18"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 12C74 5 186 2 276 7"
        stroke="#C6F81A"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SparkDoodle({
  className = "w-7 h-7",
  color = "#FF5C39",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M6 20L15 17M13 6L18 14M28 11L22 18"
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PurpleCornerBlob({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M0 0H392C382 48 336 88 268 102C206 115 176 150 132 198C92 242 42 254 0 250V0Z"
        fill="#6F3BFF"
      />
      <circle cx="295" cy="146" r="10" fill="#6F3BFF" />
      <circle cx="216" cy="198" r="16" fill="#6F3BFF" />
    </svg>
  );
}

export function CyanCornerBlob({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M0 40C54 20 96 42 138 92C176 138 242 146 312 184L320 220H0V40Z"
        fill="#38B2FF"
      />
      <circle cx="192" cy="78" r="9" fill="#38B2FF" />
    </svg>
  );
}
