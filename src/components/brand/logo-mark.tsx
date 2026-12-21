export type LogoVariant = "color" | "mono" | "inverse";

interface LogoMarkProps {
  size?: number;
  variant?: LogoVariant;
  gap?: 1.5 | 2;
  className?: string;
}

const C_CELLS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 2],
];

export function LogoMark({
  size = 32,
  variant = "color",
  gap = 1.5,
  className,
}: LogoMarkProps) {
  const outer = gap === 2 ? 2 : 2.5;
  const cell = 8;
  const step = cell + gap;

  const cFill = variant === "inverse" ? "#fff0f4" : "#0f0003";
  const isMono = variant === "mono";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {C_CELLS.map(([col, row]) => (
        <rect
          key={`${col}-${row}`}
          x={outer + col * step}
          y={outer + row * step}
          width={cell}
          height={cell}
          rx={2}
          fill={cFill}
        />
      ))}
      {isMono ? (
        <rect
          x={outer + step + 0.75}
          y={outer + step + 0.75}
          width={cell - 1.5}
          height={cell - 1.5}
          rx={1.5}
          stroke="#0f0003"
          strokeWidth={1.5}
        />
      ) : (
        <rect
          x={outer + step}
          y={outer + step}
          width={cell}
          height={cell}
          rx={2}
          fill="#fa0f42"
        />
      )}
    </svg>
  );
}
