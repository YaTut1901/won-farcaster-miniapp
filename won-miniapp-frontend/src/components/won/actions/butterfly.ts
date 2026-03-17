import type { MouseEvent, RefObject } from "react";

export function createButterflyAction(
  rowIndex: number,
  cellIndex: number,
  containerRef: RefObject<HTMLDivElement | null>,
  wrap: (row: number, col: number, handler: (event: MouseEvent) => void) => (event: MouseEvent) => void,
  execute: boolean = false
) {
  return {
    index: cellIndex,
    execute,
    function: wrap(rowIndex, cellIndex, (event: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;

      const audio = new Audio("/actions/butterfly.mp3");
      audio.currentTime = 0;
      audio.play();
      setTimeout(() => {
        audio.pause();
      }, 2000);

      const rect = container.getBoundingClientRect();
      const img = document.createElement("img");
      img.src = "/actions/butterfly.gif";
      img.alt = "";
      img.style.position = "absolute";
      img.style.left = `${event.clientX - rect.left}px`;
      img.style.top = `${event.clientY - rect.top}px`;
      img.style.width = "100px";
      img.style.height = "100px";
      img.style.transform = "translate(-50%, -80%)";
      img.style.pointerEvents = "none";
      img.style.zIndex = "10";

      container.appendChild(img);
      setTimeout(() => {
        img.remove();
      }, 2000);
    }),
  };
}
