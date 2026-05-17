import type { MouseEvent, RefObject } from "react";

export function createMountainEffectAction(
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

      // Rockfall particle effect
      const rockChars = ["⬥", "◆", "▪", "●", "◗"];
      const rockColors = ["#7a6e5e", "#5c5248", "#9a8e7e", "#6b5f4f", "#8a7e6e"];
      const count = 10;

      for (let i = 0; i < count; i++) {
        const rock = document.createElement("span");
        rock.textContent = rockChars[Math.floor(Math.random() * rockChars.length)];
        rock.style.position = "absolute";
        rock.style.left = `${originX + (Math.random() - 0.5) * 40}px`;
        rock.style.top = `${originY - 30}px`;
        rock.style.fontSize = `${6 + Math.random() * 10}px`;
        rock.style.color = rockColors[Math.floor(Math.random() * rockColors.length)];
        rock.style.pointerEvents = "none";
        rock.style.zIndex = "10";
        rock.style.opacity = "1";

        container.appendChild(rock);

        const driftX = (Math.random() - 0.5) * 100;
        const fallDistance = 40 + Math.random() * 80;
        const duration = 800 + Math.random() * 600;
        const delay = Math.random() * 200;

        rock.animate(
          [
            { transform: "translateY(0) scale(1)", opacity: 1 },
            { transform: `translate(${driftX}px, ${fallDistance}px) scale(0.5)`, opacity: 0 },
          ],
          { duration, delay, easing: "cubic-bezier(0.25, 0, 0.6, 1)", fill: "forwards" }
        );

        setTimeout(() => {
          rock.remove();
        }, duration + delay + 100);
      }

      // Dust cloud effect
      const dust = document.createElement("div");
      dust.style.position = "absolute";
      dust.style.left = `${originX}px`;
      dust.style.top = `${originY}px`;
      dust.style.width = "100px";
      dust.style.height = "60px";
      dust.style.transform = "translate(-50%, -50%)";
      dust.style.borderRadius = "50%";
      dust.style.background = "radial-gradient(ellipse, rgba(150,130,100,0.4) 0%, transparent 70%)";
      dust.style.pointerEvents = "none";
      dust.style.zIndex = "9";

      container.appendChild(dust);

      dust.animate(
        [
          { opacity: 0.6, transform: "translate(-50%, -50%) scale(0.5)" },
          { opacity: 0, transform: "translate(-50%, -70%) scale(1.5)" },
        ],
        { duration: 1200, easing: "ease-out", fill: "forwards" }
      );

      setTimeout(() => {
        dust.remove();
      }, 1300);
    }),
  };
}
