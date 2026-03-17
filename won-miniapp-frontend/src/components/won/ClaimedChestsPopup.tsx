"use client";

import { useRef, useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PrizeType, prizeTypeModel, prizeTypeMessage, prizeRarityToKeyPrices, PrizeRarity } from "../../lib/gridMapping";
import { getRunesBalance, promptUserToApprove, type ApprovalCall } from "~/lib/prizeTokens";
import { useAccount, useSendCalls, useCallsStatus, usePublicClient } from "wagmi";
import { useConnect } from "wagmi";
import { config } from "../providers/WagmiProvider";
import { useQuickAuth } from "~/hooks/useQuickAuth";

export type ClaimedChest = {
  id: number;
  prizeType: PrizeType;
  prizeRarity: PrizeRarity;
  claimedAt?: string;
};

type ClaimedChestsPopupProps = {
  chests: ClaimedChest[];
  isLoading?: boolean;
  onClose: () => void;
};

export default function ClaimedChestsPopup({ chests, isLoading = false, onClose }: ClaimedChestsPopupProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [runesBalance, setRunesBalance] = useState<bigint>(0n);
  const [isProcessingApproval, setIsProcessingApproval] = useState(false);
  const modelContainer = useRef<HTMLDivElement>(null);
  const modelRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const approvalCallsRef = useRef<ApprovalCall[] | null>(null);

  const { address, chainId: accountChainId } = useAccount();
  const { connectAsync } = useConnect();
  const { sendCalls, data: callsId, error: sendCallsError } = useSendCalls();
  const { data: callsStatus } = useCallsStatus({
    id: callsId as string,
    query: {
      enabled: !!callsId,
      refetchInterval: (data) => 
        data.state.data?.status === "CONFIRMED" ? false : 1000,
    },
  });
  const publicClient = usePublicClient();
  const { getToken } = useQuickAuth();

  const currentChest = chests[currentIndex] as ClaimedChest | undefined;

  const goNext = () => {
    if (currentIndex < chests.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const goPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleOpenChest = async () => {
    if (!currentChest) {
      console.error("No chest selected");
      return;
    }

    if (!address) {
      // Connect wallet if not connected
      try {
        await connectAsync({
          connector: config.connectors[0], // Use Farcaster Frame connector
        });
      } catch (error) {
        console.error("Failed to connect wallet:", error);
        return;
      }
    }

    if (!address) {
      console.error("No wallet address available");
      return;
    }

    if (!publicClient) {
      console.error("Public client not available");
      return;
    }

    setIsProcessingApproval(true);

    try {
      // Call promptUserToApprove directly from client
      const approvalCalls = await promptUserToApprove(
        address,
        BigInt(prizeRarityToKeyPrices[currentChest.prizeRarity]),
        publicClient
      );

      if (!approvalCalls || approvalCalls.length === 0) {
        throw new Error("No approval calls returned");
      }

      // Store approval calls for later use in API call
      approvalCallsRef.current = approvalCalls;

      // Execute approval transactions using wagmi
      const calls = approvalCalls.map((call) => ({
        to: call.to,
        data: call.data,
      }));

      sendCalls({ calls });
    } catch (error) {
      console.error("Error processing approval:", error);
      alert(error instanceof Error ? error.message : "Failed to process approval");
      setIsProcessingApproval(false);
      approvalCallsRef.current = null;
    }
  };

  useEffect(() => {
    if (!address || !publicClient) return;
    const fetchRunesBalance = async () => {
      try {
        const balance = await getRunesBalance(address as `0x${string}`, publicClient);
        setRunesBalance(balance);
      } catch (error) {
        console.error("Failed to fetch runes balance:", error);
        setRunesBalance(0n);
      }
    };
    fetchRunesBalance();
  }, [address, publicClient]);

  // Handle transaction completion - wait for CONFIRMED status before calling API
  useEffect(() => {
    // Only proceed when calls are confirmed on-chain
    if (!callsId || !approvalCallsRef.current || !currentChest || !address || callsStatus?.status !== "CONFIRMED") {
      return;
    }

    console.log("Approval transactions confirmed:", callsId);
    setIsProcessingApproval(false);
    
    // Flag to track if this effect is still valid
    let cancelled = false;

    // Call the POST endpoint to open the prize
    (async () => {
      try {
        if (cancelled) return;

        const token = await getToken();
        if (cancelled) return;

        if (!token) {
          throw new Error("No authentication token available");
        }

        const approvals = approvalCallsRef.current!.map((call) => ({
          tokenAddress: call.tokenAddress,
          amountInWei: call.approvalAmount.toString(),
        }));

        const response = await fetch("/api/prizes/open", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
          },
          body: JSON.stringify({
            address,
            prizeId: currentChest.id,
            approvals,
          }),
        });

        if (cancelled) return;

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
          throw new Error(errorData.error || `Failed to open prize: ${response.statusText}`);
        }

        const result = await response.json();
        
        if (cancelled) return;

        console.log("Prize opened successfully:", result);
        
        // Clear the approval calls ref
        approvalCallsRef.current = null;
        
        // Optionally refresh the chests list or show success message
        // You might want to add a callback prop or state update here
      } catch (error) {
        if (cancelled) return;

        console.error("Error opening prize:", error);
        alert(error instanceof Error ? error.message : "Failed to open prize");
        approvalCallsRef.current = null;
      }
    })();

    // Cleanup function to prevent state updates if component unmounts or effect re-runs
    return () => {
      cancelled = true;
    };
  }, [callsId, callsStatus?.status, currentChest, address, getToken]);

  // Handle transaction errors
  useEffect(() => {
    if (sendCallsError) {
      console.error("Approval error:", sendCallsError);
      alert("Failed to approve tokens: " + sendCallsError.message);
      setIsProcessingApproval(false);
    }
  }, [sendCallsError]);

  useEffect(() => {
    if (!modelContainer.current || !currentChest || chests.length === 0) return;

    // Show loading when switching models
    setIsModelLoading(true);

    // Flag to track if this effect instance is still valid
    let cancelled = false;
    let animationId: number;
    let loadedGroup: THREE.Group | null = null;

    // Clean up previous model immediately
    if (modelRef.current && sceneRef.current) {
      sceneRef.current.remove(modelRef.current);
      modelRef.current = null;
    }

    const scene = sceneRef.current || new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      60,
      modelContainer.current.clientWidth / modelContainer.current.clientHeight,
      0.1,
      1000
    );
    camera.position.set(0, 1, 3);

    let renderer = rendererRef.current;
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(modelContainer.current.clientWidth, modelContainer.current.clientHeight);
      modelContainer.current.innerHTML = "";
      modelContainer.current.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      // Add lights only once
      const ambient = new THREE.AmbientLight(0xffffff, 2);
      const dir = new THREE.DirectionalLight(0xffffff, 5);
      dir.position.set(5, 5, 5);
      scene.add(ambient, dir);
    }

    const loader = new GLTFLoader();
    loader.load(
      prizeTypeModel[currentChest.prizeType],
      (gltf) => {
        // Don't add to scene if this effect was cancelled
        if (cancelled) return;

        const model = gltf.scene;
        const group = new THREE.Group();
        group.add(model);
        loadedGroup = group;
        modelRef.current = group;

        const box = new THREE.Box3().setFromObject(group);
        const size = new THREE.Vector3();
        box.getSize(size);

        scene.add(group);

        camera.position.set(0, size.y / 2, size.z * 4);
        camera.lookAt(0, size.y / 2, 0);

        // Hide loading indicator once model is loaded
        setIsModelLoading(false);
      },
      undefined,
      (error) => {
        console.error("GLTF load error:", error);
        setIsModelLoading(false);
      }
    );

    const clock = new THREE.Clock();

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const time = clock.getElapsedTime();

      if (modelRef.current) {
        modelRef.current.rotation.y += 0.01;
        modelRef.current.position.y = Math.sin(time * 2) * 0.1;
      }

      renderer!.render(scene, camera);
    };
    animate();

    return () => {
      // Mark this effect as cancelled so async loads don't add to scene
      cancelled = true;
      cancelAnimationFrame(animationId);
      
      // Remove the model that was loaded by this effect instance
      if (loadedGroup && sceneRef.current) {
        sceneRef.current.remove(loadedGroup);
        if (modelRef.current === loadedGroup) {
          modelRef.current = null;
        }
      }
    };
  }, [currentChest]);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
      if (modelContainer.current) {
        modelContainer.current.innerHTML = "";
      }
    };
  }, []);

  if (isLoading) {
    return (
      <div
        className="w-full h-full flex items-center justify-center absolute top-0 left-0 backdrop-blur-md animate-fade-in z-50 pointer-events-auto"
        onClick={onClose}
      >
        <div
          className="w-3/4 h-1/2 flex relative items-center justify-center bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Panel borders */}
          <PanelBorders />
          <div className="absolute inset-0 flex items-center justify-center font-marta text-[#B8AFAA] text-xl">
            <img
              src="/loading_screen/loading.gif"
              className="w-16 h-16"
            />
          </div>
        </div>
      </div>
    );
  }

  if (chests.length === 0 || !currentChest) {
    return (
      <div
        className="w-full h-full flex items-center justify-center absolute top-0 left-0 backdrop-blur-md animate-fade-in z-50 pointer-events-auto"
        onClick={onClose}
      >
        <div
          className="w-3/4 h-1/2 flex relative items-center justify-center bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Panel borders */}
          <PanelBorders />
          <div className="absolute inset-0 flex items-center justify-center font-marta text-[#B8AFAA] text-xl">
            No chests claimed yet
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full h-full flex items-center justify-center absolute top-0 left-0 backdrop-blur-md animate-fade-in z-50 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="w-3/4 h-3/4 flex relative items-center justify-center bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Panel borders */}
        <PanelBorders />

        {/* Model container */}
        <div ref={modelContainer} className="absolute top-0 left-0 w-full h-full" />

        {/* Loading overlay */}
        {isModelLoading && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <img
              src="/loading_screen/loading.gif"
              className="w-16 h-16"
              alt="Loading"
            />
          </div>
        )}

        {/* Content overlay */}
        <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-between font-marta p-6 text-[#B8AFAA] text-center text-xl font-bold">
          <div>{prizeTypeMessage[currentChest.prizeType]}</div>

          {/* Navigation and Open Button */}
          <div className="flex flex-col items-center gap-4">
            {/* Navigation arrows */}
            <div className="flex items-center gap-4">
              {/* Left arrow */}
              <button
                onClick={goPrev}
                disabled={currentIndex === 0}
                className={`w-12 h-12 flex items-center justify-center transition-opacity duration-150 ${
                  currentIndex === 0 ? "opacity-30 cursor-not-allowed" : "opacity-100 hover:scale-110"
                }`}
              >
                <img
                  src="/chests_opening/button.webp"
                  className="w-full h-full object-contain -rotate-90"
                />
              </button>

              {/* Counter */}
              <span className="text-lg min-w-[60px]">
                {currentIndex + 1} / {chests.length}
              </span>

              {/* Right arrow */}
              <button
                onClick={goNext}
                disabled={currentIndex === chests.length - 1}
                className={`w-12 h-12 flex items-center justify-center transition-opacity duration-150 ${
                  currentIndex === chests.length - 1 ? "opacity-30 cursor-not-allowed" : "opacity-100 hover:scale-110"
                }`}
              >
                <img
                  src="/chests_opening/button.webp"
                  className="w-full h-full object-contain rotate-90"
                />
              </button>
            </div>

            {/* Open button */}
            <button 
              onClick={handleOpenChest}
              disabled={runesBalance < BigInt(prizeRarityToKeyPrices[currentChest.prizeRarity]) || isProcessingApproval}
              className="relative px-10 py-2 font-imfell text-2xl bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center flex items-center gap-2 transition-[filter] duration-200 hover:brightness-125 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:brightness-100"
            >
              {/* Top border */}
              <img src="/city_circle/h_border.png" alt="" className="absolute top-0 left-0 w-full h-[5px] pointer-events-none" />
              {/* Bottom border */}
              <img src="/city_circle/h_border.png" alt="" className="absolute bottom-0 left-0 w-full h-[5px] -scale-y-100 pointer-events-none" />
              {/* Left border */}
              <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[13px] bottom-[13px] left-0 h-[calc(100%-26px)] w-[5px] pointer-events-none" />
              {/* Right border */}
              <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[13px] bottom-[13px] right-0 h-[calc(100%-26px)] w-[5px] -scale-x-100 pointer-events-none" />
              {/* Top left corner */}
              <img src="/city_circle/corner.png" alt="" className="absolute top-0 left-0 w-[13px] h-[13px] pointer-events-none" />
              {/* Top right corner */}
              <img src="/city_circle/corner.png" alt="" className="absolute top-0 right-0 w-[13px] h-[13px] -scale-x-100 pointer-events-none" />
              {/* Bottom left corner */}
              <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 left-0 w-[13px] h-[13px] -scale-y-100 pointer-events-none" />
              {/* Bottom right corner */}
              <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 right-0 w-[13px] h-[13px] -scale-100 pointer-events-none" />
              <span className="relative z-10">
                {isProcessingApproval ? (
                  "Processing..."
                ) : (
                  <>
                    Open for{" "}
                    <span
                      style={{
                        color:
                          runesBalance < BigInt(prizeRarityToKeyPrices[currentChest.prizeRarity])
                            ? "#ef4444"
                            : undefined,
                      }}
                    >
                      {prizeRarityToKeyPrices[currentChest.prizeRarity]}
                    </span>
                  </>
                )}
              </span>
              {!isProcessingApproval && (
                <img
                  src="/chests_opening/rune.webp"
                  alt="Rune"
                  className="w-6 h-6 relative z-10"
                />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PanelBorders() {
  return (
    <div className="w-full h-full relative flex">
      <img
        src="/city_circle/h_border.png"
        alt=""
        className="absolute top-0 left-0 w-full h-[6px] pointer-events-none"
      />
      <img
        src="/city_circle/corner.png"
        alt=""
        className="absolute top-0 left-0 w-[30px] h-[30px] z-10 pointer-events-none"
      />
      <img
        src="/city_circle/corner.png"
        alt=""
        className="absolute top-0 right-0 w-[30px] h-[30px] z-10 rotate-90 pointer-events-none"
      />
      <img
        src="/city_circle/h_border.png"
        alt=""
        className="absolute bottom-0 left-0 w-full h-[6px] pointer-events-none"
      />
      <img
        src="/city_circle/corner.png"
        alt=""
        className="absolute bottom-0 right-0 w-[30px] h-[30px] z-10 rotate-180 pointer-events-none"
      />
      <img
        src="/city_circle/corner.png"
        alt=""
        className="absolute bottom-0 left-0 w-[30px] h-[30px] z-10 -rotate-90 pointer-events-none"
      />
      <img
        src="/city_circle/v_border_right.png"
        alt=""
        className="absolute top-0 right-0 w-[6px] h-full pointer-events-none"
      />
      <img
        src="/city_circle/v_border_right.png"
        alt=""
        className="absolute top-0 left-0 w-[6px] h-full pointer-events-none"
      />
      <img
        src="/city_circle/centered_corner_vertical.png"
        alt=""
        className="absolute top-1/2 -translate-y-1/2 h-10 left-0 pointer-events-none"
      />
      <img
        src="/city_circle/centered_corner_vertical.png"
        alt=""
        className="absolute top-1/2 -translate-y-1/2 rotate-180 h-10 right-0 pointer-events-none"
      />
    </div>
  );
}
