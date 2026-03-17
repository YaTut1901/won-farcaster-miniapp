"use client";

import { useState, useRef, useEffect, type CSSProperties, type ReactNode } from "react";

type CityLabelProps = {
  top: number | string;
  left: number | string;
  children?: ReactNode;
  /**
   * Outer diameter of the base circle image (pixels by default).
   */
  size?: number;
  /**
   * Scale applied to the inner image relative to `size`.
   */
  innerScale?: number;
  style?: CSSProperties;
};

export default function CityLabel({
  top,
  left,
  children,
  size = 64,
  innerScale = 0.8,
  style,
}: CityLabelProps) {
  const innerSize = size * innerScale;
  const [hovered, setHovered] = useState(false);
  const [contentWidth, setContentWidth] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const labelHeight = size * 0.75; // slightly smaller than the circle
  const padding = 16; // horizontal padding

  useEffect(() => {
    const measureWidth = () => {
    if (contentRef.current) {
      setContentWidth(contentRef.current.offsetWidth);
      }
    };

    measureWidth();

    // Re-measure after fonts are loaded to get accurate width with custom font
    if (document.fonts?.ready) {
      document.fonts.ready.then(measureWidth);
    }
  }, [children]);

  return (
    <div
      style={{
        position: "absolute",
        top,
        left,
        width: size,
        height: size,
        transform: "translate(-50%, -50%)",
        pointerEvents: "auto",
        ...style,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={typeof children === "string" ? children : undefined}
    >
      {/* Hidden element to measure content width */}
      <div
        ref={contentRef}
        style={{
          position: "absolute",
          visibility: "hidden",
          whiteSpace: "nowrap",
          fontFamily: "'Marta', sans-serif",
          fontSize: Math.max(14, size * 0.25),
          fontWeight: 700,
        }}
      >
        {children}
      </div>
      {/* Label - positioned under the circle (z-index), expands from 0 to content width */}
      <div
        style={{
          position: "absolute",
          top: (size - labelHeight) / 2, // vertically centered with circle
          left: size / 2, // starts at center of circle
          width: hovered ? contentWidth + padding * 2 : 0, // expand from 0 to content width + padding
          height: labelHeight,
          overflow: "hidden",
          opacity: hovered ? 1 : 0,
          transition: "opacity 100ms ease, width 100ms linear",
          backgroundImage: "url(/city_circle/panel_texture.webp)",
          backgroundSize: "100% 100%",
          backgroundRepeat: "no-repeat",
          borderRadius: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#B8AFAA",
          fontFamily: "'Marta', sans-serif",
          fontWeight: 700,
          fontSize: Math.max(14, size * 0.25),
          pointerEvents: hovered ? "auto" : "none",
          boxShadow: hovered ? "0 12px 22px rgba(0, 0, 0, 0.25)" : "none",
          zIndex: 0,
          whiteSpace: "nowrap",
          padding: `0 ${padding}px`,
          boxSizing: "content-box",
        }}
      >
        {/* Top horizontal border - full width, under corners */}
        <img
          src="/city_circle/h_border.png"
          alt=""
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: 5,
            pointerEvents: "none",
          }}
        />
        {/* Bottom horizontal border - full width, under corners */}
        <img
          src="/city_circle/h_border.png"
          alt=""
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width: "100%",
            height: 5,
            transform: "scaleY(-1)", // flip vertically for bottom
            pointerEvents: "none",
          }}
        />
        {/* Right top corner */}
        <img
          src="/city_circle/corner.png"
          alt=""
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            width: 13,
            height: 13,
            transform: "scaleX(-1)", // flip horizontally
            pointerEvents: "none",
          }}
        />
        {/* Right bottom corner */}
        <img
          src="/city_circle/corner.png"
          alt=""
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: 13,
            height: 13,
            transform: "scale(-1, -1)", // flip both horizontally and vertically
            pointerEvents: "none",
          }}
        />
        {/* Right side vertical border between corners */}
        <img
          src="/city_circle/centered_corner_vertical.png"
          alt=""
          style={{
            position: "absolute",
            top: 13,
            bottom: 13,
            right: 0,
            height: `calc(100% - 26px)`,
            transform: "scaleX(-1)", // flip horizontally for right side
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            textAlign: "right",
            paddingRight: 8,
          }}
        >
          {children}
        </div>
      </div>
      {/* Circle images - on top of the label */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          zIndex: 1,
        }}
      >
        <img
          src="/city_circle/circle.png"
          alt=""
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
        <img
          src="/city_circle/0.png"
          alt=""
          style={{
            position: "absolute",
            width: innerSize,
            height: innerSize,
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            objectFit: "contain",
          }}
        />
      </div>
    </div>
  );
}
