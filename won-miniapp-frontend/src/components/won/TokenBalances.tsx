"use client";

import { useEffect, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { erc20Abi } from "viem";

type TokenInfo = {
  address: `0x${string}`;
  name: string;
  symbol: string;
  isRune: boolean;
};

const ALL_TOKENS: TokenInfo[] = [
  { address: "0xAC95D2c6F70494Fe196dcdC71132E7a4c4FcDa3F", name: "Token One", symbol: "TKN1", isRune: false },
  { address: "0xCf09273418DdE1d01d8744595BC6a84d8527B44C", name: "Token Two", symbol: "TKN2", isRune: false },
  { address: "0xC71D7179f6854551b84b93fc009f7719326ABfc1", name: "Token Three", symbol: "TKN3", isRune: true },
  { address: "0x361d1d20e79de95E230a711638B61ca9Ce71D8a1", name: "Token Four", symbol: "TKN4", isRune: false },
  { address: "0x68A6Aa93a9B39390Bb4E04F6F521f0715AaEA9cc", name: "Token Five", symbol: "TKN5", isRune: false },
  { address: "0x8F9864944fCEb7f81C83C8ed57A51d697f6cEc28", name: "Token Six", symbol: "TKN6", isRune: true },
];

type TokenBalance = {
  info: TokenInfo;
  balance: bigint;
  loading: boolean;
};

interface TokenBalancesProps {
  onClose: () => void;
}

export default function TokenBalances({ onClose }: TokenBalancesProps) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const [balances, setBalances] = useState<TokenBalance[]>(
    ALL_TOKENS.map((info) => ({ info, balance: 0n, loading: true }))
  );

  useEffect(() => {
    if (!address || !publicClient) return;

    let cancelled = false;

    const fetchBalances = async () => {
      const results = await Promise.all(
        ALL_TOKENS.map(async (tokenInfo) => {
          try {
            const balance = await publicClient.readContract({
              address: tokenInfo.address,
              abi: erc20Abi,
              functionName: "balanceOf",
              args: [address],
            });
            return { info: tokenInfo, balance: balance as bigint, loading: false };
          } catch (err) {
            console.error(`Failed to fetch balance for ${tokenInfo.symbol}:`, err);
            return { info: tokenInfo, balance: 0n, loading: false };
          }
        })
      );

      if (!cancelled) {
        setBalances(results);
      }
    };

    fetchBalances();

    return () => {
      cancelled = true;
    };
  }, [address, publicClient]);

  const formatBalance = (balance: bigint): string => {
    // Assuming 18 decimals
    const whole = balance / 10n ** 18n;
    const fractional = (balance % 10n ** 18n).toString().padStart(18, "0").slice(0, 2);
    if (whole === 0n && balance > 0n) {
      return `0.${fractional}`;
    }
    return `${whole.toLocaleString()}.${fractional}`;
  };

  const runeTokens = balances.filter((b) => b.info.isRune);
  const regularTokens = balances.filter((b) => !b.info.isRune);

  return (
    <div
      className="w-full h-full flex items-center justify-center absolute top-0 left-0 backdrop-blur-md animate-fade-in z-50 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="w-[85%] max-w-[380px] flex relative flex-col bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center max-h-[75vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Panel borders */}
        <PanelBorders />

        {/* Content */}
        <div className="relative z-10 flex flex-col p-5 overflow-y-auto">
          {/* Header */}
          <div className="text-center mb-4">
            <h2 className="font-imfell text-xl text-[#d4c8b8]">Token Balances</h2>
            {!address && (
              <p className="text-sm text-[#7a6e68] mt-1 font-marta">Connect wallet to view balances</p>
            )}
          </div>

          {address && (
            <>
              {/* Runes Section */}
              <div className="mb-3">
                <div className="flex items-center gap-2 mb-2">
                  <img src="/chests_opening/rune.webp" alt="Rune" className="w-5 h-5" />
                  <span className="font-marta text-sm text-[#a89890] uppercase tracking-wider">Runes</span>
                </div>
                <div className="space-y-2">
                  {runeTokens.map((tb) => (
                    <TokenRow key={tb.info.address} tokenBalance={tb} formatBalance={formatBalance} isRune />
                  ))}
                </div>
              </div>

              {/* Divider */}
              <div className="w-full h-[1px] bg-[#4a3f3a] my-3" />

              {/* Regular Tokens Section */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-marta text-sm text-[#a89890] uppercase tracking-wider">Tokens</span>
                </div>
                <div className="space-y-2">
                  {regularTokens.map((tb) => (
                    <TokenRow key={tb.info.address} tokenBalance={tb} formatBalance={formatBalance} />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TokenRow({ tokenBalance, formatBalance, isRune = false }: { tokenBalance: TokenBalance; formatBalance: (b: bigint) => string; isRune?: boolean }) {
  const { info, balance, loading } = tokenBalance;

  return (
    <div className={`flex items-center justify-between px-3 py-2 rounded-sm ${isRune ? 'bg-[#2a1f1a]' : 'bg-[#1f1a17]'} transition-colors`}>
      <div className="flex flex-col">
        <span className="font-marta text-sm text-[#d4c8b8] font-bold">{info.symbol}</span>
        <span className="font-marta text-[10px] text-[#7a6e68] font-normal">
          {info.address.slice(0, 6)}...{info.address.slice(-4)}
        </span>
      </div>
      <div className="text-right">
        {loading ? (
          <span className="font-marta text-sm text-[#7a6e68] animate-pulse">...</span>
        ) : (
          <span className={`font-marta text-sm font-bold ${balance > 0n ? 'text-[#d4c8b8]' : 'text-[#5a4f4a]'}`}>
            {formatBalance(balance)}
          </span>
        )}
      </div>
    </div>
  );
}

function PanelBorders() {
  return (
    <>
      <img src="/city_circle/h_border.png" alt="" className="absolute top-0 left-0 w-full h-[6px] pointer-events-none z-20" />
      <img src="/city_circle/h_border.png" alt="" className="absolute bottom-0 left-0 w-full h-[6px] pointer-events-none z-20" />
      <img src="/city_circle/v_border_right.png" alt="" className="absolute top-0 left-0 w-[6px] h-full pointer-events-none z-20" />
      <img src="/city_circle/v_border_right.png" alt="" className="absolute top-0 right-0 w-[6px] h-full pointer-events-none z-20" />
      <img src="/city_circle/corner.png" alt="" className="absolute top-0 left-0 w-[24px] h-[24px] z-20 pointer-events-none" />
      <img src="/city_circle/corner.png" alt="" className="absolute top-0 right-0 w-[24px] h-[24px] z-20 rotate-90 pointer-events-none" />
      <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 right-0 w-[24px] h-[24px] z-20 rotate-180 pointer-events-none" />
      <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 left-0 w-[24px] h-[24px] z-20 -rotate-90 pointer-events-none" />
      <img src="/city_circle/centered_corner_vertical.png" alt="" className="absolute top-1/2 -translate-y-1/2 h-[24px] left-0 pointer-events-none z-20" />
      <img src="/city_circle/centered_corner_vertical.png" alt="" className="absolute top-1/2 -translate-y-1/2 rotate-180 h-[24px] right-0 pointer-events-none z-20" />
    </>
  );
}
