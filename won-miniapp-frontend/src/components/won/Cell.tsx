import type { CSSProperties, MouseEventHandler } from "react";

interface CellProps {
  width?: number | string;
  height?: number | string;
  debugStroke?: string;
  strokeWidth?: number | string;
  fill?: string;
  className?: string;
  style?: CSSProperties;
  onClick?: MouseEventHandler<SVGSVGElement>;
  execute?: boolean;
}

export default function Cell({
  width = 150,
  height = 130,
  debugStroke = "red",
  strokeWidth = 3,
  fill = "transparent",
  className,
  style,
  onClick,
  execute = true,
}: CellProps) {
  const pointerStyle = onClick && execute ? "auto" : "none";
  const handleClick: MouseEventHandler<SVGSVGElement> | undefined = execute ? onClick : undefined;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 150 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ pointerEvents: pointerStyle, ...style }}
      onClick={handleClick}
      data-cell-action={onClick && execute ? "true" : undefined}
    >
      <polygon
        points="75,0 150,32.5 150,97.5 75,130 0,97.5 0,32.5"
        stroke={debugStroke ? debugStroke : undefined}
        strokeWidth={strokeWidth}
        fill={fill}
        strokeLinejoin="round"
      />
    </svg>
  );
}
