"use client";

import { useState, useCallback } from "react";
import ClaimedChestsPopup, { type ClaimedChest } from "./ClaimedChestsPopup";
import TokenBalances from "./TokenBalances";
import { useQuickAuth } from "../../hooks/useQuickAuth";

function WalletCircle({ onChestClick, onBalancesClick }: { onChestClick: () => void; onBalancesClick: () => void }) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="absolute bottom-2 left-2 w-14 h-[206px] pointer-events-auto"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Panel - slides up from circle */}
      <div
        className={`absolute bottom-7 left-1/2 -translate-x-1/2 w-12 overflow-hidden flex flex-col items-center justify-start pt-3 z-0 box-border bg-[url('/city_circle/panel_texture.webp')] bg-[length:100%_100%] bg-no-repeat transition-all duration-200 ${
          hovered ? "h-[162px] opacity-100 shadow-[0_-12px_22px_rgba(0,0,0,0.25)]" : "h-0 opacity-0 shadow-none"
        }`}
      >
        {/* Left vertical border */}
        <img
          src="/city_circle/v_border_right.png"
          alt=""
          className="absolute top-0 left-0 w-[7px] h-full pointer-events-none"
        />
        {/* Right vertical border */}
        <img
          src="/city_circle/v_border_right.png"
          alt=""
          className="absolute top-0 right-0 w-[7px] h-full -scale-x-100 pointer-events-none"
        />
        {/* Top horizontal border */}
        <img
          src="/city_circle/h_border.png"
          alt=""
          className="absolute top-0 left-0 w-full h-[7px] pointer-events-none"
        />
        {/* Top left corner */}
        <img
          src="/city_circle/corner.png"
          alt=""
          className="absolute top-0 left-0 w-[18px] h-[18px] pointer-events-none"
        />
        {/* Top right corner */}
        <img
          src="/city_circle/corner.png"
          alt=""
          className="absolute top-0 right-0 w-[18px] h-[18px] -scale-x-100 pointer-events-none"
        />
        {/* Centered corner left */}
        <img
          src="/city_circle/centered_corner_vertical.png"
          alt=""
          className="absolute bottom-0 left-0 h-[18px] pointer-events-none rotate-90 -translate-y-1/2 origin-bottom-left"
        />
        {/* Centered corner right */}
        <img
          src="/city_circle/centered_corner_vertical.png"
          alt=""
          className="absolute bottom-0 right-0 h-[18px] pointer-events-none -rotate-90 translate-y-1/2 origin-bottom-right"
        />
        {/* Chest icon */}
        <img
          src="/menu/menu4.webp"
          alt="Chest"
          onClick={onChestClick}
          className="w-[60px] h-[60px] object-contain cursor-pointer transition-transform duration-150 hover:scale-110"
        />
        {/* Icon 1 */}
        <img
          src="/menu/1.webp"
          alt="Balances"
          onClick={onBalancesClick}
          className="w-[38px] h-[38px] object-contain cursor-pointer transition-transform duration-150 mt-2 hover:scale-110"
        />
      </div>

      {/* Circle with wallet icon - on top of panel */}
      <div className="absolute bottom-0 left-0 w-14 h-14 z-10">
        <img
          src="/city_circle/circle.png"
          alt=""
          className="absolute inset-0 w-full h-full object-contain"
        />
        <img
          src="/menu/wallet.svg"
          alt="Wallet"
          className="absolute w-7 h-7 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 object-contain"
        />
      </div>
    </div>
  );
}

export default function Interface({ mapName }: { mapName: string }) {
  const [showChestsPopup, setShowChestsPopup] = useState(false);
  const [showBalancesPopup, setShowBalancesPopup] = useState(false);
  const [claimedChests, setClaimedChests] = useState<ClaimedChest[]>([]);
  const [freeOpenAvailable, setFreeOpenAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { getToken } = useQuickAuth();

  const fetchClaimedChests = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = await getToken();
      if (!token) {
        console.error("No auth token available");
        return;
      }

      const response = await fetch("/api/prizes", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setClaimedChests(data.chests || []);
        setFreeOpenAvailable(data.freeOpenAvailable ?? false);
      } else {
        console.error("Failed to fetch claimed chests");
      }
    } catch (error) {
      console.error("Error fetching claimed chests:", error);
    } finally {
      setIsLoading(false);
    }
  }, [getToken]);

  const handleChestClick = () => {
    setShowChestsPopup(true);
    fetchClaimedChests();
  };

  const handleChestOpened = () => {
    // Refresh the chests list after a chest is opened
    fetchClaimedChests();
  };

  return (
    <div className="absolute top-0 left-0 p-2 w-full h-full pointer-events-none font-marta text-[#B8AFAA] text-md font-bold">
      <div className="relative inline-block px-4 py-2 pointer-events-auto bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center">
        <img
          src="/city_circle/h_border.png"
          alt=""
          className="absolute top-0 left-0 w-full h-[6px] pointer-events-none"
        />
        <img
          src="/city_circle/corner.png"
          alt=""
          className="absolute top-0 left-0 w-[20px] h-[20px] z-10 pointer-events-none"
        />
        <img
          src="/city_circle/corner.png"
          alt=""
          className="absolute top-0 right-0 w-[20px] h-[20px] z-10 rotate-90 pointer-events-none"
        />
        <img
          src="/city_circle/h_border.png"
          alt=""
          className="absolute bottom-0 left-0 w-full h-[6px] pointer-events-none"
        />
        <img
          src="/city_circle/corner.png"
          alt=""
          className="absolute bottom-0 right-0 w-[20px] h-[20px] z-10 rotate-180 pointer-events-none"
        />
        <img
          src="/city_circle/corner.png"
          alt=""
          className="absolute bottom-0 left-0 w-[20px] h-[20px] z-10 -rotate-90 pointer-events-none"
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
          className="absolute top-1/2 -translate-y-1/2 h-[20px] left-0 pointer-events-none"
        />
        <img
          src="/city_circle/centered_corner_vertical.png"
          alt=""
          className="absolute top-1/2 -translate-y-1/2 rotate-180 h-[20px] right-0 pointer-events-none"
        />
        {mapName}
      </div>

      {/* Wallet circle in bottom left corner */}
      <WalletCircle onChestClick={handleChestClick} onBalancesClick={() => setShowBalancesPopup(true)} />

      {/* Claimed chests popup */}
      {showChestsPopup && (
        <ClaimedChestsPopup
          chests={claimedChests}
          freeOpenAvailable={freeOpenAvailable}
          isLoading={isLoading}
          onClose={() => setShowChestsPopup(false)}
          onChestOpened={handleChestOpened}
        />
      )}

      {/* Token balances popup */}
      {showBalancesPopup && (
        <TokenBalances onClose={() => setShowBalancesPopup(false)} />
      )}
    </div>
  );
}
