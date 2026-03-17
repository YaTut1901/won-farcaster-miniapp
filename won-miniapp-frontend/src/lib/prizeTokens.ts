import { PrizeType, TokensProbability, PrizeRarity, prizeRarityToKeyPrices, prizeTypeToAvailableTokens, runesAddresses } from "./gridMapping";
import { createPublicClient, http, erc20Abi, encodeFunctionData, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { getChainById } from "./chains";

export type TokenBalance = {
    token: `0x${string}`;
    balance: bigint;
};

type AllocatedBalance = {
    address: string;
    balance: string;
};

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;

const getPublicClient = () => {
    const chainId = process.env.NEXT_PUBLIC_APP_CHAIN_ID;
    if (!chainId) {
        throw new Error("NEXT_PUBLIC_APP_CHAIN_ID environment variable is not set");
    }
    const chain = getChainById(Number(chainId));
    if (!chain) {
        throw new Error(`Unsupported chain ID: ${chainId}`);
    }
    return createPublicClient({
        chain,
        transport: http(),
    });
};

const getHotWalletAddress = (): `0x${string}` => {
    const privateKey = process.env.APP_HOT_WALLET_PK;
    if (!privateKey) {
        throw new Error("APP_HOT_WALLET_PK environment variable is not set");
    }
    const account = privateKeyToAccount(privateKey as `0x${string}`);
    return account.address;
};

const getAllocatedBalances = async (tokenAddresses: `0x${string}`[]): Promise<Map<string, bigint>> => {
    // Lazy import to avoid bundling better-sqlite3 in client-side code
    const { getPrizesDb } = await import("./prizes/db");
    const db = getPrizesDb();
    const placeholders = tokenAddresses.map(() => "?").join(", ");
    const stmt = db.prepare(`
        SELECT address, balance FROM tokenBalances 
        WHERE address IN (${placeholders})
    `);

    const rows = stmt.all(...tokenAddresses) as AllocatedBalance[];
    const allocatedMap = new Map<string, bigint>();

    for (const row of rows) {
        allocatedMap.set(row.address.toLowerCase(), BigInt(row.balance));
    }

    return allocatedMap;
};

const getTokenBalances = async (prizeType: PrizeType): Promise<TokenBalance[]> => {
    const walletAddress = getHotWalletAddress();
    const publicClient = getPublicClient();
    const availableTokens = prizeTypeToAvailableTokens[prizeType];
    const tokenAddresses = Object.keys(availableTokens) as `0x${string}`[];

    // Get already allocated balances from database
    const allocatedBalances = await getAllocatedBalances(tokenAddresses);

    const balances: TokenBalance[] = await Promise.all(
        tokenAddresses.map(async (token) => {
            let onChainBalance: bigint;

            if (token === ZERO_ADDRESS) {
                // Native token (ETH, etc.)
                onChainBalance = await publicClient.getBalance({ address: walletAddress });
            } else {
                // ERC20 token
                onChainBalance = await publicClient.readContract({
                    address: token,
                    abi: erc20Abi,
                    functionName: "balanceOf",
                    args: [walletAddress],
                });
            }

            // Subtract allocated balance from on-chain balance
            const allocated = allocatedBalances.get(token.toLowerCase()) ?? 0n;
            const availableBalance = onChainBalance > allocated ? onChainBalance - allocated : 0n;

            return { token, balance: availableBalance };
        })
    );

    return balances;
};

const getAmountsToTransfer = (tokenBalances: TokenBalance[], prizeRarity: PrizeRarity): TokenBalance[] => {
    const cost = prizeRarityToKeyPrices[prizeRarity];

    for (const tokenBalance of tokenBalances) {
        const random = Math.random() * 1.9 + 0.1;
        // Calculate transfer amount as whole tokens (integer)
        const transferAmount = Math.floor(random * cost);
        tokenBalance.balance = BigInt(transferAmount);
    }

    return tokenBalances;
};

/**
 * Selects tokens using weighted random selection with logarithmic scaling.
 * Weight = log(balance + 1) * probability coefficient
 * 
 * Logarithmic scaling prevents tokens with very large balances (e.g., ERC20s)
 * from completely dominating tokens with small balances (e.g., NFTs).
 * 
 * Example: NFT (balance=9) vs ERC20 (balance=1,000,000)
 * - Without log: 9 vs 1,000,000 → NFT has 0.0009% chance
 * - With log: log(10)≈2.3 vs log(1,000,001)≈13.8 → NFT has ~14% chance
 * 
 * @param tokenBalances - Array of tokens with their balances
 * @param tokenProbabilities - Record of token addresses to probability coefficients
 * @param amount - Number of tokens to select
 * @returns Array of selected token addresses
 */
const selectTokens = (
    tokenBalances: TokenBalance[],
    tokenProbabilities: TokensProbability,
    amount: number
): TokenBalance[] => {
    // Calculate weighted scores using logarithmic scaling: log(balance + 1) * probability
    // Filter out tokens with zero balance or missing probability
    const weightedTokens = tokenBalances
        .map(tb => {
            const probability = tokenProbabilities[tb.token] ?? 0;
            // Use log(balance + 1) to handle balance=0 case and compress large ranges
            // This prevents high-balance tokens from completely dominating
            const logBalance = Math.log(Number(tb.balance) + 1);
            const weight = logBalance * probability;
            return {
                token: tb.token,
                balance: tb.balance,
                weight
            };
        })
        .filter(wt => wt.weight > 0);

    if (weightedTokens.length === 0) {
        return [];
    }

    const selectedTokens: TokenBalance[] = [];

    // Select 'amount' tokens using weighted random selection
    for (let i = 0; i < amount && weightedTokens.length > 0; i++) {
        // Calculate total weight of remaining tokens
        const totalWeight = weightedTokens.reduce((sum, wt) => sum + wt.weight, 0);

        // Generate random number in range [0, totalWeight)
        const random = Math.random() * totalWeight;

        // Find the token that corresponds to this random value
        let cumulativeWeight = 0;
        let selectedIndex = 0;

        for (let j = 0; j < weightedTokens.length; j++) {
            cumulativeWeight += weightedTokens[j].weight;
            if (random < cumulativeWeight) {
                selectedIndex = j;
                break;
            }
        }

        // Add selected token to results
        selectedTokens.push(weightedTokens[selectedIndex]);

        // Remove selected token from pool to avoid duplicates
        weightedTokens.splice(selectedIndex, 1);
    }

    return selectedTokens;
};

export const getPrizeTokens = async (prizeType: PrizeType, prizeRarity: PrizeRarity): Promise<TokenBalance[]> => {
    // 1) get balance of each token for app wallet
    const tokenBalances = await getTokenBalances(prizeType);

    // 2) select tokens using selectTokens function
    const tokenProbabilities = prizeTypeToAvailableTokens[prizeType];
    const selectedTokens = selectTokens(tokenBalances, tokenProbabilities, prizeRarity);

    if (selectedTokens.length === 0) {
        return [];
    }

    // 3) calculate total amount of tokens to be transferred as RAND(0.1 - 1.9) * cost of opening the prize
    const tokensWithAmounts = getAmountsToTransfer(selectedTokens, prizeRarity);

    // 4) concat all into string csv
    return tokensWithAmounts;
};

export const getPrizeRarity = (): PrizeRarity => {
    const random = Math.random() * 100;
    if (random < 1) {
        return PrizeRarity.LEGENDARY;  // 1%
    } else if (random < 6) {
        return PrizeRarity.EPIC;       // 5%
    } else if (random < 20) {
        return PrizeRarity.RARE;       // 14%
    } else if (random < 50) {
        return PrizeRarity.UNCOMMON;   // 30%
    } else {
        return PrizeRarity.COMMON;     // 50%
    }
};

export const getRunesBalance = async (
    userAddress: `0x${string}`,
    publicClient: PublicClient
): Promise<bigint> => {
    let totalBalance = 0n;

    for (const address of runesAddresses) {
        const rawBalance = await publicClient.readContract({
            address: address as `0x${string}`,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [userAddress],
        });

        totalBalance += rawBalance as bigint;
    }

    return totalBalance;
};

    // 1. for each token from runesAddresses:
    //    1) get user balance, if balance is >= required amount then prompt user to approve required amount and transfer to app wallet
    //    2) if balance is < required amount then prompt user to approve all available amount and transfer it to app wallet
    // 2. transfer tokens specified in database from app wallet to user wallet
    // 3. subtract transferred amount from app wallet balance in db
    // 4. return transfered amounts to display on ui

export type ApprovalCall = {
    tokenAddress: `0x${string}`;
    approvalAmount: bigint;
    to: `0x${string}`;
    data: `0x${string}`;
};

/**
 * Prepares approval transactions for runes tokens from user wallet to app wallet.
 * Iterates through runesAddresses and calculates how much of each token needs to be approved
 * based on user's balance until the required amount is met.
 * 
 * @param userAddress - The user's wallet address
 * @param amount - The total amount of runes needed (raw balance, in wei)
 * @returns Array of approval call data that can be executed using wagmi's useSendCalls
 * 
 * @example
 * // If amount = 60n, runesAddresses[0] has balance 40n, runesAddresses[1] has balance 30n:
 * // Returns: [
 * //   { tokenAddress: runesAddresses[0], approvalAmount: 40n, ... },
 * //   { tokenAddress: runesAddresses[1], approvalAmount: 20n, ... }
 * // ]
 */
export const promptUserToApprove = async (
    userAddress: `0x${string}`,
    amount: bigint,
    publicClient: ReturnType<typeof createPublicClient>
): Promise<ApprovalCall[]> => {
    const appWalletAddress = process.env.NEXT_PUBLIC_APP_WALLET_ADDRESS as `0x${string}`;
    
    if (!appWalletAddress) {
        throw new Error("NEXT_PUBLIC_APP_WALLET_ADDRESS environment variable is not set");
    }
    
    const approvalCalls: ApprovalCall[] = [];
    
    let remainingAmount = amount;
    
    for (const tokenAddress of runesAddresses) {
        if (remainingAmount <= 0n) {
            break;
        }
        
        const address = tokenAddress as `0x${string}`;
        
        // Get user's raw balance
        const rawBalance = (await publicClient.readContract({
            address,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [userAddress],
        })) as bigint;
        
        if (rawBalance <= 0n) {
            continue; // Skip tokens with zero balance
        }
        
        // Calculate how much to approve from this token
        const amountToApprove = rawBalance >= remainingAmount 
            ? remainingAmount 
            : rawBalance;
        
        // Create approval call data using ERC20 approve function
        const approvalData = encodeFunctionData({
            abi: erc20Abi,
            functionName: "approve",
            args: [appWalletAddress, amountToApprove],
        });
        
        approvalCalls.push({
            tokenAddress: address,
            approvalAmount: amountToApprove,
            to: address,
            data: approvalData,
        });
        
        remainingAmount -= amountToApprove;
    }
    
    if (remainingAmount > 0n) {
        throw new Error(
            `Insufficient balance: need ${amount} tokens, but user only has ${amount - remainingAmount}`
        );
    }
    
    return approvalCalls;
};

