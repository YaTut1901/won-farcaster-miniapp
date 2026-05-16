import type { MouseEvent, RefObject } from "react";

export function createSnowEffectAction(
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

      const rect = container.getBoundingClientRect();
      const originX = event.clientX - rect.left;
      const originY = event.clientY - rect.top;

      // Create multiple snowflake particles
      const snowflakes = ["❄", "❅", "❆", "✻", "·"];
      const count = 12;

      for (let i = 0; i < count; i++) {
        const flake = document.createElement("span");
        flake.textContent = snowflakes[Math.floor(Math.random() * snowflakes.length)];
        flake.style.position = "absolute";
        flake.style.left = `${originX + (Math.random() - 0.5) * 80}px`;
        flake.style.top = `${originY - 20}px`;
        flake.style.fontSize = `${10 + Math.random() * 14}px`;
        flake.style.color = "#e8eef5";
        flake.style.pointerEvents = "none";
        flake.style.zIndex = "10";
        flake.style.opacity = "0.9";
        flake.style.textShadow = "0 0 4px rgba(200,220,255,0.6)";

        container.appendChild(flake);

        const driftX = (Math.random() - 0.5) * 60;
        const fallDistance = 80 + Math.random() * 60;
        const duration = 1500 + Math.random() * 1000;
        const delay = Math.random() * 400;

        flake.animate(
          [
            { transform: "translateY(0) rotate(0deg)", opacity: 0.9 },
            { transform: `translate(${driftX}px, ${fallDistance}px) rotate(${180 + Math.random() * 180}deg)`, opacity: 0 },
          ],
          { duration, delay, easing: "ease-out", fill: "forwards" }
        );

        setTimeout(() => {
          flake.remove();
        }, duration + delay + 100);
      }
    }),
  };
}
