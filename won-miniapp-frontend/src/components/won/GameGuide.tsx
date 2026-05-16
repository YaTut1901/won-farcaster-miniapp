"use client";

import { useState, useCallback } from "react";

interface GameGuideProps {
  onComplete: () => void;
}

const GUIDE_SLIDES = [
  {
    title: "Welcome, Traveler!",
    text: "You are an explorer in the World of Nations. Ancient lands filled with treasures await your discovery.",
    icon: "⚔️",
  },
  {
    title: "Explore the Map",
    text: "Tap on map cells to search for hidden treasure chests. Each cell may contain a chest with valuable tokens inside.",
    icon: "🗺️",
  },
  {
    title: "Open Chests with Runes",
    text: "Use Runes to unlock your chests and claim the tokens within. Once a day, you get one free chest opening!",
    icon: "🔮",
  },
  {
    title: "New Adventures Daily",
    text: "Every time you load the game, a fresh piece of the map is revealed with new cells, tokens, and chests to discover.",
    icon: "✨",
  },
];

export default function GameGuide({ onComplete }: GameGuideProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [fadeState, setFadeState] = useState<"in" | "out">("in");

  const isLastSlide = currentSlide === GUIDE_SLIDES.length - 1;
  const isFirstSlide = currentSlide === 0;
  const slide = GUIDE_SLIDES[currentSlide];

  const transitionTo = useCallback((nextIndex: number) => {
    setFadeState("out");
    setTimeout(() => {
      setCurrentSlide(nextIndex);
      setFadeState("in");
    }, 250);
  }, []);

  const handleNext = () => {
    if (isLastSlide) {
      onComplete();
    } else {
      transitionTo(currentSlide + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirstSlide) {
      transitionTo(currentSlide - 1);
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center animate-fade-in">
      {/* Background overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "url('/city_circle/panel_texture.webp')",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />

      {/* Decorative vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_30%,_rgba(0,0,0,0.6)_100%)]" />

      {/* Main content panel */}
      <div className="relative w-[85%] max-w-[400px] mx-auto">
        {/* Panel with borders */}
        <div className="relative bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center shadow-[0_0_60px_rgba(0,0,0,0.5)]">
          {/* Top border */}
          <img
            src="/city_circle/h_border.png"
            alt=""
            className="absolute top-0 left-0 w-full h-[6px] pointer-events-none"
          />
          {/* Bottom border */}
          <img
            src="/city_circle/h_border.png"
            alt=""
            className="absolute bottom-0 left-0 w-full h-[6px] pointer-events-none"
          />
          {/* Left border */}
          <img
            src="/city_circle/v_border_right.png"
            alt=""
            className="absolute top-0 left-0 w-[6px] h-full pointer-events-none"
          />
          {/* Right border */}
          <img
            src="/city_circle/v_border_right.png"
            alt=""
            className="absolute top-0 right-0 w-[6px] h-full pointer-events-none"
          />
          {/* Corners */}
          <img
            src="/city_circle/corner.png"
            alt=""
            className="absolute top-0 left-0 w-[24px] h-[24px] z-10 pointer-events-none"
          />
          <img
            src="/city_circle/corner.png"
            alt=""
            className="absolute top-0 right-0 w-[24px] h-[24px] z-10 rotate-90 pointer-events-none"
          />
          <img
            src="/city_circle/corner.png"
            alt=""
            className="absolute bottom-0 right-0 w-[24px] h-[24px] z-10 rotate-180 pointer-events-none"
          />
          <img
            src="/city_circle/corner.png"
            alt=""
            className="absolute bottom-0 left-0 w-[24px] h-[24px] z-10 -rotate-90 pointer-events-none"
          />
          {/* Centered corner decorations */}
          <img
            src="/city_circle/centered_corner_vertical.png"
            alt=""
            className="absolute top-1/2 -translate-y-1/2 h-[24px] left-0 pointer-events-none"
          />
          <img
            src="/city_circle/centered_corner_vertical.png"
            alt=""
            className="absolute top-1/2 -translate-y-1/2 rotate-180 h-[24px] right-0 pointer-events-none"
          />

          {/* Content */}
          <div className="px-8 py-10 flex flex-col items-center text-center min-h-[340px] justify-between">
            {/* Skip button */}
            <button
              onClick={handleSkip}
              className="absolute top-3 right-4 font-marta text-[#7a6e68] text-sm hover:text-[#B8AFAA] transition-colors duration-200 z-20"
            >
              Skip
            </button>

            {/* Slide content with fade */}
            <div
              className="flex flex-col items-center gap-4 flex-1 justify-center transition-opacity duration-250"
              style={{ opacity: fadeState === "in" ? 1 : 0 }}
            >
              {/* Icon */}
              <div className="text-5xl mb-2 drop-shadow-lg">
                {slide.icon}
              </div>

              {/* Title */}
              <h2 className="font-imfell text-2xl text-[#d4c8b8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                {slide.title}
              </h2>

              {/* Description */}
              <p className="font-marta text-[#B8AFAA] text-base leading-relaxed max-w-[280px]">
                {slide.text}
              </p>
            </div>

            {/* Progress dots */}
            <div className="flex items-center gap-2 mt-6 mb-4">
              {GUIDE_SLIDES.map((_, i) => (
                <div
                  key={i}
                  className="w-2 h-2 rounded-full transition-all duration-300"
                  style={{
                    backgroundColor: i === currentSlide ? "#d4c8b8" : "#4a3f3a",
                    transform: i === currentSlide ? "scale(1.3)" : "scale(1)",
                  }}
                />
              ))}
            </div>

            {/* Navigation buttons */}
            <div className="flex items-center gap-3 w-full justify-center">
              {/* Back button */}
              <button
                onClick={handlePrev}
                disabled={isFirstSlide}
                className={`w-10 h-10 flex items-center justify-center transition-all duration-150 ${
                  isFirstSlide ? "opacity-0 pointer-events-none" : "opacity-100 hover:scale-110"
                }`}
              >
                <img
                  src="/chests_opening/button.webp"
                  className="w-full h-full object-contain -rotate-90"
                  alt="Previous"
                />
              </button>

              {/* Next / Begin button */}
              <button
                onClick={handleNext}
                className="relative px-8 py-2 font-imfell text-xl bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center transition-[filter] duration-200 hover:brightness-125 group"
              >
                {/* Button borders */}
                <img src="/city_circle/h_border.png" alt="" className="absolute top-0 left-0 w-full h-[4px] pointer-events-none" />
                <img src="/city_circle/h_border.png" alt="" className="absolute bottom-0 left-0 w-full h-[4px] -scale-y-100 pointer-events-none" />
                <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[10px] bottom-[10px] left-0 h-[calc(100%-20px)] w-[4px] pointer-events-none" />
                <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[10px] bottom-[10px] right-0 h-[calc(100%-20px)] w-[4px] -scale-x-100 pointer-events-none" />
                <img src="/city_circle/corner.png" alt="" className="absolute top-0 left-0 w-[10px] h-[10px] pointer-events-none" />
                <img src="/city_circle/corner.png" alt="" className="absolute top-0 right-0 w-[10px] h-[10px] -scale-x-100 pointer-events-none" />
                <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 left-0 w-[10px] h-[10px] -scale-y-100 pointer-events-none" />
                <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 right-0 w-[10px] h-[10px] -scale-100 pointer-events-none" />
                <span className="relative z-10 text-[#d4c8b8]">
                  {isLastSlide ? "Begin" : "Next"}
                </span>
              </button>

              {/* Forward button */}
              <button
                onClick={handleNext}
                disabled={isLastSlide}
                className={`w-10 h-10 flex items-center justify-center transition-all duration-150 ${
                  isLastSlide ? "opacity-0 pointer-events-none" : "opacity-100 hover:scale-110"
                }`}
              >
                <img
                  src="/chests_opening/button.webp"
                  className="w-full h-full object-contain rotate-90"
                  alt="Next"
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
