"use client";

import type { CSSProperties, MouseEventHandler } from "react";
import Cell from "./Cell";

interface RowProps {
  count?: number;
  gap?: number;
  cellWidth?: number;
  cellHeight?: number;
  debugStroke?: string;
  strokeWidth?: number | string;
  fill?: string;
  className?: string;
  style?: CSSProperties;
  actions?: { index: number; function: MouseEventHandler; execute?: boolean }[];
}

export default function Row({
  count = 3,
  gap = 8,
  cellWidth,
  cellHeight,
  debugStroke,
  strokeWidth,
  fill,
  className,
  style,
  actions,
}: RowProps) {
  return (
    <div
      className={className}
      style={{
        display: "flex",
        alignItems: "center",
        gap,
        pointerEvents: "auto",
        ...style,
      }}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <Cell
          key={idx}
          width={cellWidth}
          height={cellHeight}
          debugStroke={debugStroke}
          strokeWidth={strokeWidth}
          fill={fill}
          onClick={actions?.find((action) => action.index === idx)?.function}
          execute={actions?.find((action) => action.index === idx)?.execute}
        />
      ))}
    </div>
  );
}
