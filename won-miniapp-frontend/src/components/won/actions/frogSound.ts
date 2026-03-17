import type { MouseEvent, RefObject } from "react";

export function createFrogSoundAction(
  rowIndex: number,
  cellIndex: number,
  containerRef: RefObject<HTMLDivElement | null>,
  wrap: (row: number, col: number, handler: (event: MouseEvent) => void) => (event: MouseEvent) => void,
  execute: boolean = false
) {
  return {
    index: cellIndex,
    execute,
    function: wrap(rowIndex, cellIndex, () => {
      const container = containerRef.current;
      if (!container) return;

      const audio = new Audio("/actions/frog.mp3");
      audio.currentTime = 0;
      audio.play();
    }),
  };
}
