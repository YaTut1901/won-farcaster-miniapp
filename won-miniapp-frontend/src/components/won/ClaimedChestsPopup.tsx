"use client";

import { useRef, useEffect, useState, useCallback } from "react";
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

type OpenResult = {
  success: boolean;
  transferred?: { token: string; amount: string }[];
  freeOpen?: boolean;
  error?: string;
};

type ClaimedChestsPopupProps = {
  chests: ClaimedChest[];
  freeOpenAvailable: boolean;
  isLoading?: boolean;
  onClose: () => void;
  onChestOpened?: () => void;
};

const RARITY_LABELS: Record<PrizeRarity, string> = {
  [PrizeRarity.COMMON]: "Common",
  [PrizeRarity.UNCOMMON]: "Uncommon",
  [PrizeRarity.RARE]: "Rare",
  [PrizeRarity.EPIC]: "Epic",
  [PrizeRarity.LEGENDARY]: "Legendary",
};

const RARITY_COLORS: Record<PrizeRarity, string> = {
  [PrizeRarity.COMMON]: "#9ca3af",
  [PrizeRarity.UNCOMMON]: "#22c55e",
  [PrizeRarity.RARE]: "#3b82f6",
  [PrizeRarity.EPIC]: "#a855f7",
  [PrizeRarity.LEGENDARY]: "#f59e0b",
};

export default function ClaimedChestsPopup({ chests, freeOpenAvailable, isLoading = false, onClose, onChestOpened }: ClaimedChestsPopupProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [runesBalance, setRunesBalance] = useState<bigint>(0n);
  const [isProcessingApproval, setIsProcessingApproval] = useState(false);
  const [openResult, setOpenResult] = useState<OpenResult | null>(null);
  const [useFreeOpen, setUseFreeOpen] = useState(false);
  const modelContainer = useRef<HTMLDivElement>(null);
  const modelRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const approvalCallsRef = useRef<ApprovalCall[] | null>(null);

  const { address, chainId: accountChainId } = useAccount();
  const { connectAsync } = useConnect();
  const { sendCalls, data: callsId, error: sendCallsError } = useSendCalls();
  const { data: callsStatus } = useCallsStatus({
    id: callsId?.id as string,
    query: {
      enabled: !!callsId,
      refetchInterval: (data) => 
        data.state.data?.status === "success" ? false : 1000,
    },
  });
  const publicClient = usePublicClient();
  const { getToken } = useQuickAuth();

  const currentChest = chests[currentIndex] as ClaimedChest | undefined;

  const goNext = () => {
    if (currentIndex < chests.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setOpenResult(null);
    }
  };

  const goPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setOpenResult(null);
    }
  };

  const handleFreeOpen = useCallback(async () => {
    if (!currentChest || !address) return;

    setIsProcessingApproval(true);
    setOpenResult(null);

    try {
      const token = await getToken();
      if (!token) throw new Error("No authentication token available");

      const response = await fetch("/api/prizes/open", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          address,
          prizeId: currentChest.id,
          freeOpen: true,
          approvals: [],
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(errorData.error || `Failed: ${response.statusText}`);
      }

      const result = await response.json();
      setOpenResult({
        success: true,
        transferred: result.transferred,
        freeOpen: true,
      });
      onChestOpened?.();
    } catch (error) {
      setOpenResult({
        success: false,
        error: error instanceof Error ? error.message : "Failed to open chest",
      });
    } finally {
      setIsProcessingApproval(false);
    }
  }, [currentChest, address, getToken, onChestOpened]);

  const handleOpenChest = async () => {
    if (!currentChest) {
      console.error("No chest selected");
      return;
    }

    // If using free open, take the shortcut path
    if (useFreeOpen && freeOpenAvailable) {
      await handleFreeOpen();
      return;
    }

    if (!address) {
      try {
        await connectAsync({
          connector: config.connectors[0],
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
    setOpenResult(null);

    try {
      const approvalCalls = await promptUserToApprove(
        address,
        BigInt(prizeRarityToKeyPrices[currentChest.prizeRarity]),
        publicClient
      );

      if (!approvalCalls || approvalCalls.length === 0) {
        throw new Error("No approval calls returned");
      }

      approvalCallsRef.current = approvalCalls;

      const calls = approvalCalls.map((call) => ({
        to: call.to,
        data: call.data,
      }));

      sendCalls({ calls });
    } catch (error) {
      console.error("Error processing approval:", error);
      setOpenResult({
        success: false,
        error: error instanceof Error ? error.message : "Failed to process approval",
      });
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

  // Handle transaction completion
  useEffect(() => {
    if (!callsId || !approvalCallsRef.current || !currentChest || !address || callsStatus?.status !== "success") {
      return;
    }

    setIsProcessingApproval(false);
    
    let cancelled = false;

    (async () => {
      try {
        if (cancelled) return;

        const token = await getToken();
        if (cancelled) return;

        if (!token) throw new Error("No authentication token available");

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
          throw new Error(errorData.error || `Failed: ${response.statusText}`);
        }

        const result = await response.json();
        if (cancelled) return;

        setOpenResult({
          success: true,
          transferred: result.transferred,
          freeOpen: false,
        });
        approvalCallsRef.current = null;
        onChestOpened?.();
      } catch (error) {
        if (cancelled) return;
        setOpenResult({
          success: false,
          error: error instanceof Error ? error.message : "Failed to open chest",
        });
        approvalCallsRef.current = null;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [callsId, callsStatus?.status, currentChest, address, getToken, onChestOpened]);

  // Handle transaction errors
  useEffect(() => {
    if (sendCallsError) {
      console.error("Approval error:", sendCallsError);
      setOpenResult({
        success: false,
        error: "Failed to approve tokens: " + sendCallsError.message,
      });
      setIsProcessingApproval(false);
    }
  }, [sendCallsError]);

  useEffect(() => {
    if (!modelContainer.current || !currentChest || chests.length === 0) return;

    setIsModelLoading(true);

    let cancelled = false;
    let animationId: number;
    let loadedGroup: THREE.Group | null = null;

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

      const ambient = new THREE.AmbientLight(0xffffff, 2);
      const dir = new THREE.DirectionalLight(0xffffff, 5);
      dir.position.set(5, 5, 5);
      scene.add(ambient, dir);
    }

    const loader = new GLTFLoader();
    loader.load(
      prizeTypeModel[currentChest.prizeType],
      (gltf) => {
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
      cancelled = true;
      cancelAnimationFrame(animationId);
      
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
          <PanelBorders />
          <div className="absolute inset-0 flex items-center justify-center font-marta text-[#B8AFAA] text-xl">
            No chests claimed yet
          </div>
        </div>
      </div>
    );
  }

  const runesCost = BigInt(prizeRarityToKeyPrices[currentChest.prizeRarity]);
  const hasEnoughRunes = runesBalance >= runesCost;
  const canFreeOpen = freeOpenAvailable && !openResult;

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
          {/* Title + rarity badge */}
          <div className="flex flex-col items-center gap-1">
            <div>{prizeTypeMessage[currentChest.prizeType]}</div>
            <span
              className="text-sm font-bold px-3 py-0.5 rounded-full mt-1"
              style={{
                color: RARITY_COLORS[currentChest.prizeRarity],
                border: `1px solid ${RARITY_COLORS[currentChest.prizeRarity]}40`,
                backgroundColor: `${RARITY_COLORS[currentChest.prizeRarity]}15`,
              }}
            >
              {RARITY_LABELS[currentChest.prizeRarity]}
            </span>
          </div>

          {/* Success/Error result overlay */}
          {openResult && (
            <div className="absolute inset-0 flex items-center justify-center z-20 backdrop-blur-sm rounded-lg">
              <div className="flex flex-col items-center gap-3 p-6 text-center">
                {openResult.success ? (
                  <>
                    <div className="text-4xl">🎉</div>
                    <div className="text-[#d4c8b8] text-lg font-bold font-imfell">
                      {openResult.freeOpen ? "Free Chest Opened!" : "Chest Opened!"}
                    </div>
                    {openResult.transferred && openResult.transferred.length > 0 && (
                      <div className="text-sm text-[#B8AFAA] space-y-1">
                        <div className="mb-1">Tokens received:</div>
                        {openResult.transferred.map((t, i) => (
                          <div key={i} className="font-mono text-xs">
                            {t.amount} × {t.token.slice(0, 6)}...{t.token.slice(-4)}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="text-4xl">❌</div>
                    <div className="text-red-400 text-lg font-bold font-imfell">
                      Opening Failed
                    </div>
                    <div className="text-sm text-[#B8AFAA] max-w-[240px]">
                      {openResult.error}
                    </div>
                  </>
                )}
                <StyledButton onClick={() => setOpenResult(null)}>
                  {openResult.success ? "Continue" : "Try Again"}
                </StyledButton>
              </div>
            </div>
          )}

          {/* Navigation and Open Button */}
          <div className="flex flex-col items-center gap-3">
            {/* Navigation arrows */}
            <div className="flex items-center gap-4">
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

              <span className="text-lg min-w-[60px]">
                {currentIndex + 1} / {chests.length}
              </span>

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

            {/* Free open toggle */}
            {canFreeOpen && (
              <button
                onClick={() => setUseFreeOpen(!useFreeOpen)}
                className={`text-sm px-4 py-1 rounded-full transition-all duration-200 font-marta ${
                  useFreeOpen
                    ? "bg-[#22c55e]/20 text-[#22c55e] border border-[#22c55e]/40"
                    : "bg-transparent text-[#7a6e68] border border-[#7a6e68]/30 hover:text-[#B8AFAA]"
                }`}
              >
                {useFreeOpen ? "✓ Free Open Selected" : "Use Free Open"}
              </button>
            )}

            {/* Open button */}
            <StyledButton
              onClick={handleOpenChest}
              disabled={(!hasEnoughRunes && !useFreeOpen) || isProcessingApproval || !!openResult}
            >
              <span className="relative z-10">
                {isProcessingApproval ? (
                  "Processing..."
                ) : useFreeOpen && canFreeOpen ? (
                  "Open Free ✨"
                ) : (
                  <>
                    Open for{" "}
                    <span
                      style={{
                        color: !hasEnoughRunes ? "#ef4444" : undefined,
                      }}
                    >
                      {prizeRarityToKeyPrices[currentChest.prizeRarity]}
                    </span>
                  </>
                )}
              </span>
              {!isProcessingApproval && !(useFreeOpen && canFreeOpen) && (
                <img
                  src="/chests_opening/rune.webp"
                  alt="Rune"
                  className="w-6 h-6 relative z-10"
                />
              )}
            </StyledButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function StyledButton({ onClick, disabled, children }: { onClick?: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button 
      onClick={onClick}
      disabled={disabled}
      className="relative px-10 py-2 font-imfell text-2xl bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center flex items-center gap-2 transition-[filter] duration-200 hover:brightness-125 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:brightness-100"
    >
      <img src="/city_circle/h_border.png" alt="" className="absolute top-0 left-0 w-full h-[5px] pointer-events-none" />
      <img src="/city_circle/h_border.png" alt="" className="absolute bottom-0 left-0 w-full h-[5px] -scale-y-100 pointer-events-none" />
      <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[13px] bottom-[13px] left-0 h-[calc(100%-26px)] w-[5px] pointer-events-none" />
      <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[13px] bottom-[13px] right-0 h-[calc(100%-26px)] w-[5px] -scale-x-100 pointer-events-none" />
      <img src="/city_circle/corner.png" alt="" className="absolute top-0 left-0 w-[13px] h-[13px] pointer-events-none" />
      <img src="/city_circle/corner.png" alt="" className="absolute top-0 right-0 w-[13px] h-[13px] -scale-x-100 pointer-events-none" />
      <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 left-0 w-[13px] h-[13px] -scale-y-100 pointer-events-none" />
      <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 right-0 w-[13px] h-[13px] -scale-100 pointer-events-none" />
      {children}
    </button>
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
