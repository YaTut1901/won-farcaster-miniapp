import { base, degen, mainnet, optimism, unichain, celo, foundry } from "viem/chains";
import type { Chain } from "viem";

export const supportedChains = [base, optimism, mainnet, degen, unichain, celo, foundry] as const;

export const getChainById = (chainId: number): Chain | undefined => {
    return supportedChains.find(c => c.id === chainId);
};
