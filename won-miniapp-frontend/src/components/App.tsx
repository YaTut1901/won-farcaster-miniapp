"use client";

import { useEffect, useRef, useState } from "react";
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

// Dev mode bypass: skip Farcaster context check for local testing
// Usage: add ?dev=1 to the URL when running on foundry chain (31337)
function useIsDevMode() {
  const [isDevMode, setIsDevMode] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsDevMode(
      params.get('dev') === '1'
      && Number(process.env.NEXT_PUBLIC_APP_CHAIN_ID) === 31337
    );
  }, []);
  return isDevMode;
}

export default function App(
  { title }: AppProps = { title: "Neynar Starter Kit" }
) {
  const isDevMode = useIsDevMode();

  // --- Hooks ---
  const {
    isSDKLoaded,
    context,
    setInitialTab,
    setActiveTab,
    currentTab,
  } = useMiniApp();

  const { user: neynarUser } = useNeynarUser(context || undefined);

  // Local tab state for dev mode (Farcaster SDK tabs don't work without context)
  const [devTab, setDevTab] = useState<Tab>(Tab.Home);

  const activeTab = isDevMode ? devTab : currentTab;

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
    if (isDevMode) {
      setDevTab(Tab.Map);
    } else {
      setActiveTab(Tab.Map);
    }
  };

  // --- Effects ---
  useEffect(() => {
    if (isSDKLoaded && !isDevMode) {
      setInitialTab(Tab.Home);
    }
  }, [isSDKLoaded, isDevMode, setInitialTab]);

  useEffect(() => {
    const audio = new Audio(mapMusic);
    audio.loop = true;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  if (!context && !isDevMode) {
    return <OutOfFarcaster />;
  }

  // In production, wait for SDK
  if (!isSDKLoaded && !isDevMode) {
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
      {activeTab === Tab.Home && <Home handleAirdropClick={handleAirdropClick} />}
      {activeTab === Tab.Map && <Activity safeAreaInsets={context?.client.safeAreaInsets} />}
    </div>
  );
}

