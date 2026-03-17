"use client";

import { useEffect, useRef, useState, type PointerEvent, type MouseEvent } from "react";
import Grid from "./Grid";
import { gridMapping, cellTypeToAction, PrizeType } from "../../lib/gridMapping";
import { useAccount } from "wagmi";
import { useQuickAuth } from "~/hooks/useQuickAuth";
import CityLabel from "./CityLabel";
import ClaimPrizeWindow from "./ClaimPrizeWindow";

export type SafeAreaInsets = {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
};

interface MapProps {
  safeAreaInsets?: SafeAreaInsets | null;
  scale?: number;
  onReady?: () => void;
}

export type CellCheckResult = { available: boolean; id?: number; ts: number; prizeType?: PrizeType };
type PrizeClaimWindow = { id: number; row: number; col: number; prizeType: PrizeType };

const MAP_ID = 1;

// Threshold in pixels - if pointer moves more than this, it's a drag not a tap
const TAP_THRESHOLD = 10;

export default function Map({ safeAreaInsets, scale = 0.8, onReady }: MapProps) {
  const { status, signIn, getToken } = useQuickAuth();
  const [token, setToken] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [lastPointer, setLastPointer] = useState<{ x: number; y: number } | null>(null);
  const [bounds, setBounds] = useState<{ minX: number; maxX: number; minY: number; maxY: number } | null>(null);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  const activeActionRef = useRef<string | null>(null);
  const [claimPrizeWindowOpen, setClaimPrizeWindowOpen] = useState<PrizeClaimWindow | null>(null);
  const cellCacheRef = useRef(new window.Map<string, CellCheckResult>());
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const hasDraggedRef = useRef(false);
  const activePointerRef = useRef<{ id: number; target: HTMLDivElement } | null>(null);
  const hasCalledOnReady = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (status === "authenticated" && isImageLoaded && !hasCalledOnReady.current) {
      hasCalledOnReady.current = true;
      onReady?.();
    }
  }, [status, isImageLoaded, onReady]);

  const clampPosition = (
    next: { x: number; y: number },
    limit: { minX: number; maxX: number; minY: number; maxY: number }
  ) => ({
    x: Math.min(limit.maxX, Math.max(limit.minX, next.x)),
    y: Math.min(limit.maxY, Math.max(limit.minY, next.y)),
  });

  const computeBounds = (
    containerWidth: number,
    containerHeight: number,
    imageWidth: number,
    imageHeight: number,
    imageScale: number
  ) => {
    const scaledWidth = imageWidth * imageScale;
    const scaledHeight = imageHeight * imageScale;

    const centerX = (containerWidth - scaledWidth) / 2;
    const centerY = (containerHeight - scaledHeight) / 2;

    const minX = scaledWidth > containerWidth ? containerWidth - scaledWidth : centerX;
    const maxX = scaledWidth > containerWidth ? 0 : centerX;
    const minY = scaledHeight > containerHeight ? containerHeight - scaledHeight : centerY;
    const maxY = scaledHeight > containerHeight ? 0 : centerY;

    return { minX, maxX, minY, maxY };
  };

  const recalcBounds = () => {
    const container = containerRef.current;
    const img = imageRef.current;
    if (!container || !img || !img.naturalWidth || !img.naturalHeight) return;

    const containerRect = container.getBoundingClientRect();
    const nextBounds = computeBounds(
      containerRect.width,
      containerRect.height,
      img.naturalWidth,
      img.naturalHeight,
      scale
    );

    setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
    setBounds(nextBounds);
    setPosition((prev) => clampPosition(prev, nextBounds));
  };

  useEffect(() => {
    if (status !== "authenticated") {
      signIn();
    }
  }, [status, signIn]);

  useEffect(() => {
    if (status === "authenticated") {
      getToken().then((token) => {
        setToken(token);
      });
    }
  }, [status, getToken]);

  useEffect(() => {
    recalcBounds();
    const handleResize = () => recalcBounds();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const checkCellAvailability = async (
    rowIndex: number,
    colIndex: number
  ): Promise<CellCheckResult> => {
    const key = `${rowIndex}-${colIndex}`;
    const cached = cellCacheRef.current.get(key);
    if (cached && Date.now() - cached.ts < 1_000) {
      return cached;
    }

    if (!token) {
      return { available: false, ts: Date.now() };
    }

    try {
      const res = await fetch("/api/prizes/check", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ map: MAP_ID, row: rowIndex, col: colIndex }),
      });

      if (!res.ok) {
        return { available: false, ts: Date.now() };
      }

      const data = await res.json();
      const result: CellCheckResult = {
        available: !!data.available,
        id: data.id as number | undefined,
        prizeType: data.prizeType as PrizeType | undefined,
        ts: Date.now(),
      };
      cellCacheRef.current.set(key, result);
      return result;
    } catch (err) {
      console.error("Failed to check cell availability", err);
      return { available: false, ts: Date.now() };
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Track start position for tap vs drag detection
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    hasDraggedRef.current = false;
    // Store pointer info for later capture when drag is detected
    activePointerRef.current = { id: event.pointerId, target: event.currentTarget };

    setIsDragging(claimPrizeWindowOpen ? false : true);
    setLastPointer({ x: event.clientX, y: event.clientY });
    // Don't capture pointer immediately - wait until we know it's a drag
    // This allows click events to reach cells for taps
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !lastPointer) return;

    // Check if we've moved beyond tap threshold
    if (!hasDraggedRef.current && pointerStartRef.current) {
      const dx = event.clientX - pointerStartRef.current.x;
      const dy = event.clientY - pointerStartRef.current.y;
      if (Math.abs(dx) > TAP_THRESHOLD || Math.abs(dy) > TAP_THRESHOLD) {
        hasDraggedRef.current = true;
        // Now capture pointer since we know it's a drag
        if (activePointerRef.current) {
          const { id, target } = activePointerRef.current;
          if (!target.hasPointerCapture(id)) {
            target.setPointerCapture(id);
          }
        }
      }
    }

    const deltaX = event.clientX - lastPointer.x;
    const deltaY = event.clientY - lastPointer.y;

    setPosition((prev) => {
      const next = { x: prev.x + deltaX, y: prev.y + deltaY };
      return bounds ? clampPosition(next, bounds) : next;
    });
    setLastPointer({ x: event.clientX, y: event.clientY });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    setIsDragging(false);
    setLastPointer(null);
    pointerStartRef.current = null;
    activePointerRef.current = null;
    // Reset hasDraggedRef after a short delay to allow onClick to check it
    setTimeout(() => {
      hasDraggedRef.current = false;
    }, 50);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const createCellAction =
    (rowIndex: number, index: number, handler: (event: MouseEvent) => void) =>
      async (event: MouseEvent) => {
        // Don't trigger cell action if this was a drag, not a tap
        if (hasDraggedRef.current) {
          return;
        }

        const key = `${rowIndex}-${index}`;
        if (activeActionRef.current) return;
        activeActionRef.current = key;

        try {
          // 1. Check if prize is available at this cell
          const result = await checkCellAvailability(rowIndex, index);
          if (!result.available || !result.id) {
            return;
          }

          // 2. Play animation/effect
          handler(event);

          // 3. Attempt to claim the prize after animation starts
          setTimeout(() => {
            setClaimPrizeWindowOpen({ id: result.id!, row: rowIndex, col: index, prizeType: result.prizeType! });
          }, 1500);
        } finally {
          setTimeout(() => {
            activeActionRef.current = null;
          }, 1200);
        }
      };

  const gridActions = (() => {
    const actionsByRow: Record<number, Array<{ index: number; execute: boolean; function: (event: MouseEvent) => void }>> = {};

    for (const [key, cellType] of Object.entries(gridMapping)) {
      const [rowIndexStr, colIndexStr] = key.split("-");
      const rowIndex = parseInt(rowIndexStr, 10);
      const colIndex = parseInt(colIndexStr, 10);

      const actionCreator = cellTypeToAction[cellType];
      if (!actionCreator) continue;

      if (!actionsByRow[rowIndex]) {
        actionsByRow[rowIndex] = [];
      }

      // All cells are now clickable - availability is checked server-side on click
      actionsByRow[rowIndex].push(
        actionCreator(rowIndex, colIndex, contentRef, createCellAction, true)
      );
    }

    return Object.entries(actionsByRow).map(([rowIndexStr, actions]) => ({
      rowIndex: parseInt(rowIndexStr, 10),
      actions,
    }));
  })();

  return (
    <div
      ref={containerRef}
      style={{
        paddingTop: safeAreaInsets?.top ?? 0,
        paddingBottom: safeAreaInsets?.bottom ?? 0,
        paddingLeft: safeAreaInsets?.left ?? 0,
        paddingRight: safeAreaInsets?.right ?? 0,
        position: "relative",
        minHeight: "100vh",
        overflow: "hidden",
        touchAction: "none",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div
        ref={contentRef}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: imageSize ? `${imageSize.width * scale}px` : "auto",
          height: imageSize ? `${imageSize.height * scale}px` : "auto",
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
          transition: isDragging ? "none" : "transform 120ms ease-out",
          userSelect: "none",
        }}
      >
        <img
          src="/bgs/1.png"
          alt=""
          ref={imageRef}
          onLoad={() => {
            recalcBounds();
            setIsImageLoaded(true);
          }}
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            maxWidth: "none",
            maxHeight: "none",
            zIndex: -1,
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
          }}
        >
          <Grid
            rows={10}
            cols={13}
            gap={5}
            rowGap={-38}
            cellWidth={115}
            cellHeight={115}
            debugStroke="transparent"
            strokeWidth={5}
            style={{ position: "absolute", top: -30, left: -65 }}
            actions={gridActions}
          />
        </div>
        <CityLabel
          top={338}
          left={835}
          size={60}
        >
          Rebels camp
        </CityLabel>
      </div>
      {claimPrizeWindowOpen && (
        <ClaimPrizeWindow
          mapId={MAP_ID}
          id={claimPrizeWindowOpen.id}
          row={claimPrizeWindowOpen.row}
          col={claimPrizeWindowOpen.col}
          prizeType={claimPrizeWindowOpen.prizeType}
          token={token ?? ""}
          cellCacheRef={cellCacheRef}
          onClose={() => setClaimPrizeWindowOpen(null)}
        />
      )}
    </div>
  );
}
