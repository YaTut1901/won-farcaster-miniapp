import type { MouseEvent, RefObject } from "react";

export function createBirdsFlyAction(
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

      const audio = new Audio("/actions/birds.mp3");
      audio.play()

      const rect = container.getBoundingClientRect();
      const img = document.createElement("img");
      img.src = "/actions/birds.gif";
      img.alt = "";
      img.style.position = "absolute";
      img.style.left = `${event.clientX - rect.left}px`;
      img.style.top = `${event.clientY - rect.top}px`;
      img.style.width = "80px";
      img.style.height = "80px";
      img.style.transform = "translate(-50%, -80%)";
      img.style.pointerEvents = "none";
      img.style.zIndex = "10";

      container.appendChild(img);
      img.animate(
        [
          { transform: "translate(-50%, -80%)" },
          { transform: "translate(calc(-50% + 120px), calc(-80% - 120px))" },
        ],
        { duration: 2000, easing: "ease-in-out", fill: "forwards" }
      );
      setTimeout(() => {
        img.remove();
      }, 1900);
    }),
  };
}
