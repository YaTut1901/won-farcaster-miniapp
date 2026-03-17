"use client";

import type { CSSProperties, MouseEventHandler } from "react";
import Row from "./Row";

interface GridProps {
  rows?: number;
  cols?: number;
  gap?: number;
  rowGap?: number;
  cellWidth?: number;
  cellHeight?: number;
  debugStroke?: string;
  strokeWidth?: number | string;
  fill?: string;
  className?: string;
  style?: CSSProperties;
  actions?: { rowIndex: number; actions: { index: number; function: MouseEventHandler; execute?: boolean }[] }[];
}

export default function Grid({
  rows = 3,
  cols = 3,
  gap = 8,
  rowGap = 8,
  cellWidth,
  cellHeight,
  debugStroke,
  strokeWidth,
  fill,
  className,
  style,
  actions,
}: GridProps) {
  const effectiveCellWidth = typeof cellWidth === "number" ? cellWidth : 150;

  return (
    <div
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        pointerEvents: "auto",
        ...style,
      }}
    >
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <Row
          key={rowIdx}
          count={cols}
          gap={gap}
          cellWidth={cellWidth}
          cellHeight={cellHeight}
          debugStroke={debugStroke}
          strokeWidth={strokeWidth}
          fill={fill}
          actions={actions?.find((row) => row.rowIndex === rowIdx)?.actions}
          style={{
            marginTop: rowIdx === 0 ? 0 : rowGap,
            marginLeft: rowIdx % 2 !== 1 ? effectiveCellWidth / 2 + 3 : 0,
          }}
        />
      ))}
    </div>
  );
}
