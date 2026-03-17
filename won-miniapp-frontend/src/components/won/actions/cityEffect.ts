import type { MouseEvent, RefObject } from "react";

export function createCityEffectAction(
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

      // Play window sound for 1s, then hey sound for 1s
      const windowAudio = new Audio("/actions/window.mp3");
      windowAudio.currentTime = 0;
      windowAudio.play();
      setTimeout(() => {
        windowAudio.pause();
        const heyAudio = new Audio("/actions/hey.mp3");
        heyAudio.currentTime = 0;
        heyAudio.play();
        setTimeout(() => {
          heyAudio.pause();
        }, 1000);
      }, 1000);

      const rect = container.getBoundingClientRect();
      const img = document.createElement("img");
      img.src = "/actions/smoke.gif";
      img.alt = "";
      img.style.position = "absolute";
      img.style.left = `${event.clientX - rect.left}px`;
      img.style.top = `${event.clientY - rect.top}px`;
      img.style.width = "120px";
      img.style.height = "120px";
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
