"use client";

import { useEffect, useRef } from "react";
import { useMiniApp } from "@neynar/react";
import { useNeynarUser } from "../hooks/useNeynarUser";
import { OutOfFarcaster } from "./ui/OutOfFarcaster";
import Activity from "./won/Activity";
import Home from "./won/Home";
import { mapMusic } from "../lib/gridMapping";

// --- Types ---
export enum Tab {
  Home = "home",
  Map = "map",
}

export interface AppProps {
  title?: string;
}

/**
 * App component serves as the main container for the mini app interface.
 * 
 * This component orchestrates the overall mini app experience by:
 * - Managing tab navigation and state
 * - Handling Farcaster mini app initialization
 * - Coordinating wallet and context state
 * - Providing error handling and loading states
 * - Rendering the appropriate tab content based on user selection
 * 
 * The component integrates with the Neynar SDK for Farcaster functionality
 * and Wagmi for wallet management. It provides a complete mini app
 * experience with multiple tabs for different functionality areas.
 * 
 * Features:
 * - Tab-based navigation (Home, Actions, Context, Wallet)
 * - Farcaster mini app integration
 * - Wallet connection management
 * - Error handling and display
 * - Loading states for async operations
 * 
 * @param props - Component props
 * @param props.title - Optional title for the mini app (defaults to "Neynar Starter Kit")
 * 
 * @example
 * ```tsx
 * <App title="My Mini App" />
 * ```
 */
export default function App(
  { title }: AppProps = { title: "Neynar Starter Kit" }
) {
  // --- Hooks ---
  const {
    isSDKLoaded,
    context,
    setInitialTab,
    setActiveTab,
    currentTab,
  } = useMiniApp();

  const { user: neynarUser } = useNeynarUser(context || undefined);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioStartedRef = useRef(false);

  const playMusic = () => {
    if (audioRef.current && !audioStartedRef.current) {
      audioRef.current
        .play()
        .then(() => {
          audioStartedRef.current = true;
        })
        .catch((err) => {
          console.warn("Map audio failed to play:", err);
        });
    }
  };

  const handleAirdropClick = () => {
    playMusic();
    setActiveTab(Tab.Map);
  };

  // --- Effects ---
  /**
   * Sets the initial tab to "home" when the SDK is loaded.
   * 
   * This effect ensures that users start on the home tab when they first
   * load the mini app. It only runs when the SDK is fully loaded to
   * prevent errors during initialization.
   */
  useEffect(() => {
    if (isSDKLoaded) {
      setInitialTab(Tab.Home);
    }
  }, [isSDKLoaded, setInitialTab]);

  useEffect(() => {
    const audio = new Audio(mapMusic);
    audio.loop = true;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  // Dev mode bypass: skip Farcaster context check for local testing
  // Usage: add ?dev=1 to the URL when running on foundry chain (31337)
  const isDevMode = typeof window !== 'undefined' 
    && new URLSearchParams(window.location.search).get('dev') === '1'
    && Number(process.env.NEXT_PUBLIC_APP_CHAIN_ID) === 31337;

  if (!context && !isDevMode) {
    return <OutOfFarcaster />;
  }

  // --- Early Returns ---
  if (!isSDKLoaded) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="spinner h-8 w-8 mx-auto mb-4"></div>
          <p>Loading SDK...</p>
        </div>
      </div>
    );
  }

  // --- Render ---
  return (
    <div
      style={{
        paddingTop: context?.client.safeAreaInsets?.top ?? 0,
        paddingBottom: context?.client.safeAreaInsets?.bottom ?? 0,
        paddingLeft: context?.client.safeAreaInsets?.left ?? 0,
        paddingRight: context?.client.safeAreaInsets?.right ?? 0,
        position: "relative",
      }}
    >
      {currentTab === Tab.Home && <Home handleAirdropClick={handleAirdropClick} />}
      {currentTab === Tab.Map && <Activity safeAreaInsets={context?.client.safeAreaInsets} />}
    </div>
  );
}

