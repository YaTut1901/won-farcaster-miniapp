import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getPrizesDb } from "~/lib/prizes/db";
import { getNeynarClient } from "~/lib/neynar";
import { createClient } from "@farcaster/quick-auth";
import { createPublicClient, createWalletClient, http, erc20Abi, type PublicClient, type Chain } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { getChainById } from "~/lib/chains";
import { TokenBalance } from "~/lib/prizeTokens";

export const runtime = "nodejs";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

const openPrizeSchema = z.object({
  address: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  prizeId: z.number().int(),
  freeOpen: z.boolean().optional().default(false),
  approvals: z.array(
    z.object({
      tokenAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
      amountInWei: z.string(), // BigInt as string
    })
  ).optional().default([]),
});

type PrizeRow = {
  id: number;
  map: number;
  row: number;
  col: number;
  takenByFid: number;
  prizeType: number;
  prizeRarity: number;
  availableTokens: string;
  openedAt: number;
};

function getClients() {
  const chainId = process.env.NEXT_PUBLIC_APP_CHAIN_ID;
  if (!chainId) {
    throw new Error("NEXT_PUBLIC_APP_CHAIN_ID environment variable is not set");
  }
  const chain = getChainById(Number(chainId));
  if (!chain) {
    throw new Error(`Unsupported chain ID: ${chainId}`);
  }

  const privateKey = process.env.APP_HOT_WALLET_PK;
  if (!privateKey) {
    throw new Error("APP_HOT_WALLET_PK environment variable is not set");
  }

  const account = privateKeyToAccount(privateKey as `0x${string}`);

  const publicClient = createPublicClient({
    chain,
    transport: http(),
  });

  return { publicClient, account, chain };
}

function parseAvailableTokens(availableTokensStr: string): TokenBalance[] {
  if (!availableTokensStr) return [];
  
  const parts = availableTokensStr.split(",");
  const tokens: TokenBalance[] = [];
  
  // Format: "token1,balance1,token2,balance2,..."
  for (let i = 0; i < parts.length; i += 2) {
    if (parts[i] && parts[i + 1]) {
      tokens.push({
        token: parts[i] as `0x${string}`,
        balance: BigInt(parts[i + 1]),
      });
    }
  }
  
  return tokens;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getStartOfDayUTC(): number {
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return startOfDay.getTime();
}

function canUseFreeOpen(db: ReturnType<typeof getPrizesDb>, fid: number): boolean {
  const startOfDay = getStartOfDayUTC();
  const stmt = db.prepare(
    "SELECT COUNT(*) as count FROM freeOpens WHERE fid = ? AND openedAt >= ?"
  );
  const result = stmt.get(fid, startOfDay) as { count: number };
  return result.count === 0;
}

function recordFreeOpen(db: ReturnType<typeof getPrizesDb>, fid: number): void {
  const stmt = db.prepare(
    "INSERT INTO freeOpens (fid, openedAt) VALUES (?, ?)"
  );
  stmt.run(fid, Date.now());
}

async function checkAllowances(
  publicClient: PublicClient,
  userAddress: `0x${string}`,
  appWalletAddress: `0x${string}`,
  approvals: { tokenAddress: string; amountInWei: string }[]
): Promise<{ sufficient: boolean; insufficientTokens: string[] }> {
  const insufficientTokens: string[] = [];

  for (const approval of approvals) {
    const allowance = await publicClient.readContract({
      address: approval.tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "allowance",
      args: [userAddress, appWalletAddress],
    });

    if (allowance < BigInt(approval.amountInWei)) {
      insufficientTokens.push(approval.tokenAddress);
    }
  }

  return {
    sufficient: insufficientTokens.length === 0,
    insufficientTokens,
  };
}

async function transferFromUser(
  publicClient: PublicClient,
  account: PrivateKeyAccount,
  chain: Chain,
  userAddress: `0x${string}`,
  appWalletAddress: `0x${string}`,
  approvals: { tokenAddress: string; amountInWei: string }[]
): Promise<{ success: boolean; hashes: string[]; error?: string }> {
  const hashes: string[] = [];

  for (const approval of approvals) {
    try {
      const { request } = await publicClient.simulateContract({
        account,
        address: approval.tokenAddress as `0x${string}`,
        abi: erc20Abi,
        functionName: "transferFrom",
        args: [userAddress, appWalletAddress, BigInt(approval.amountInWei)],
      });

      const walletClient = createWalletClient({
        account,
        chain,
        transport: http(),
      });

      // Let wallet client estimate gas fresh to avoid OutOfGas errors
      const hash = await walletClient.writeContract({
        ...request,
        gas: undefined,
      });

      // Wait for transaction confirmation
      await publicClient.waitForTransactionReceipt({ hash });
      hashes.push(hash);
    } catch (error) {
      console.error(`Failed to transferFrom for token ${approval.tokenAddress}:`, error);
      return {
        success: false,
        hashes,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  return { success: true, hashes };
}

async function transferToUser(
  publicClient: PublicClient,
  account: PrivateKeyAccount,
  chain: Chain,
  userAddress: `0x${string}`,
  prizeTokens: TokenBalance[],
  retries: number = MAX_RETRIES
): Promise<{ success: boolean; hashes: string[]; transferred: TokenBalance[]; error?: string }> {
  const hashes: string[] = [];
  const transferred: TokenBalance[] = [];

  for (const token of prizeTokens) {
    let lastError: Error | null = null;
    let success = false;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const { request } = await publicClient.simulateContract({
          account,
          address: token.token,
          abi: erc20Abi,
          functionName: "transfer",
          args: [userAddress, token.balance],
        });

        const walletClient = createWalletClient({
          account,
          chain,
          transport: http(),
        });

        // Let wallet client estimate gas fresh to avoid OutOfGas errors
        const hash = await walletClient.writeContract({
          ...request,
          gas: undefined,
        });

        // Wait for transaction confirmation
        await publicClient.waitForTransactionReceipt({ hash });
        hashes.push(hash);
        transferred.push(token);
        success = true;
        break;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error("Unknown error");
        console.error(
          `Attempt ${attempt + 1}/${retries} failed to transfer token ${token.token}:`,
          error
        );
        if (attempt < retries - 1) {
          await sleep(RETRY_DELAY_MS);
        }
      }
    }

    if (!success) {
      return {
        success: false,
        hashes,
        transferred,
        error: lastError?.message || "Transfer failed after retries",
      };
    }
  }

  return { success: true, hashes, transferred };
}

async function refundUser(
  publicClient: PublicClient,
  account: PrivateKeyAccount,
  chain: Chain,
  userAddress: `0x${string}`,
  approvals: { tokenAddress: string; amountInWei: string }[]
): Promise<{ success: boolean; hashes: string[] }> {
  const hashes: string[] = [];

  for (const approval of approvals) {
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const { request } = await publicClient.simulateContract({
          account,
          address: approval.tokenAddress as `0x${string}`,
          abi: erc20Abi,
          functionName: "transfer",
          args: [userAddress, BigInt(approval.amountInWei)],
        });

        const walletClient = createWalletClient({
          account,
          chain,
          transport: http(),
        });

        // Let wallet client estimate gas fresh to avoid OutOfGas errors
        const hash = await walletClient.writeContract({
          ...request,
          gas: undefined,
        });

        await publicClient.waitForTransactionReceipt({ hash });
        hashes.push(hash);
        break;
      } catch (error) {
        console.error(
          `Refund attempt ${attempt + 1}/${MAX_RETRIES} failed for token ${approval.tokenAddress}:`,
          error
        );
        if (attempt < MAX_RETRIES - 1) {
          await sleep(RETRY_DELAY_MS);
        }
      }
    }
  }

  return { success: hashes.length === approvals.length, hashes };
}

function updateTokenBalances(
  db: ReturnType<typeof getPrizesDb>,
  transferred: TokenBalance[]
): void {
  // Fetch all current token balances
  const existingRows = db.prepare("SELECT address, balance FROM tokenBalances").all() as { address: string; balance: string }[];
  const existingMap = new Map<string, bigint>();
  for (const { address, balance } of existingRows) {
    try {
      existingMap.set(address, BigInt(balance));
    } catch {
      existingMap.set(address, 0n);
    }
  }

  // Subtract transferred amounts for each address
  for (const token of transferred) {
    const current = existingMap.get(token.token) ?? 0n;
    existingMap.set(token.token, current - token.balance);
  }

  // Save all balances at once
  const insertMany = db.prepare(`
    INSERT INTO tokenBalances (address, balance) VALUES (@address, @balance)
    ON CONFLICT(address) DO UPDATE SET balance = @balance
  `);

  const transaction = db.transaction((entries: [string, bigint][]) => {
    for (const [address, balance] of entries) {
      insertMany.run({ address, balance: balance.toString() });
    }
  });

  transaction([...existingMap]);
}

export async function POST(request: NextRequest) {
  // 1. Validate JWT to get user's FID
  const authHeader = request.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";

  if (!token) {
    return NextResponse.json(
      { error: "Authorization bearer token is required" },
      { status: 401 }
    );
  }

  const quickAuthClient = createClient();
  const domain = process.env.NEXT_PUBLIC_URL
    ? new URL(process.env.NEXT_PUBLIC_URL).host
    : "";

  let fid: string | number;
  try {
    const payload = await quickAuthClient.verifyJwt({
      token,
      domain,
    });
    fid = payload.sub;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "JWT verification failed", details: message },
      { status: 401 }
    );
  }

  // 2. Parse and validate request body
  const json = await request.json().catch(() => null);
  const parsed = openPrizeSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { address, prizeId, approvals, freeOpen } = parsed.data;
  const userAddress = address as `0x${string}`;

  // 3. Verify that provided address belongs to this FID
  const neynarClient = getNeynarClient();
  const usersResponse = await neynarClient.fetchBulkUsers({ fids: [Number(fid)] });

  if (usersResponse.users.length === 0) {
    return NextResponse.json(
      { error: "Provided Farcaster ID does not exist", fid },
      { status: 400 }
    );
  }

  const user = usersResponse.users[0];
  const allowedAddresses = new Set([
    ...user.verified_addresses.eth_addresses.map((addr) => addr.toLowerCase()),
    user.custody_address.toLowerCase(),
  ]);

  if (!allowedAddresses.has(userAddress.toLowerCase())) {
    return NextResponse.json(
      { error: "Provided address does not belong to this user", address },
      { status: 403 }
    );
  }

  // 4. Get prize from database and verify ownership
  const db = getPrizesDb();
  const selectPrize = db.prepare(
    "SELECT id, map, row, col, takenByFid, prizeType, prizeRarity, availableTokens, openedAt FROM prizes WHERE id = @id"
  );
  const prize = selectPrize.get({ id: prizeId }) as PrizeRow | undefined;

  if (!prize) {
    return NextResponse.json(
      { error: "Prize not found", prizeId },
      { status: 404 }
    );
  }

  if (prize.takenByFid !== Number(fid)) {
    return NextResponse.json(
      { error: "Prize does not belong to this user", prizeId },
      { status: 403 }
    );
  }

  if (prize.openedAt !== 0) {
    return NextResponse.json(
      { error: "Prize already opened", prizeId, openedAt: prize.openedAt },
      { status: 409 }
    );
  }

  // 5. Check free open eligibility
  const isFreeOpen = freeOpen && canUseFreeOpen(db, Number(fid));

  if (freeOpen && !isFreeOpen) {
    return NextResponse.json(
      { error: "Free open already used today" },
      { status: 400 }
    );
  }

  // 6. Initialize blockchain clients
  const { publicClient, account, chain } = getClients();
  const appWalletAddress = account.address;

  // 7. Transfer runes from user (skip if free open)
  let transferFromResult: { success: boolean; hashes: string[]; error?: string } = { success: true, hashes: [] };

  if (!isFreeOpen) {
    if (approvals.length === 0) {
      return NextResponse.json(
        { error: "Approvals are required for paid chest opening" },
        { status: 400 }
      );
    }

    // Check allowances
    const allowanceCheck = await checkAllowances(
      publicClient,
      userAddress,
      appWalletAddress,
      approvals
    );

    if (!allowanceCheck.sufficient) {
      return NextResponse.json(
        {
          error: "Insufficient allowance for some tokens",
          insufficientTokens: allowanceCheck.insufficientTokens,
        },
        { status: 400 }
      );
    }

    // Transfer runes from user to app wallet
    transferFromResult = await transferFromUser(
      publicClient,
      account,
      chain,
      userAddress,
      appWalletAddress,
      approvals
    );

    if (!transferFromResult.success) {
      return NextResponse.json(
        {
          error: "Failed to transfer runes from user",
          details: transferFromResult.error,
          completedTransfers: transferFromResult.hashes,
        },
        { status: 500 }
      );
    }
  }

  // 8. Parse prize tokens and transfer to user
  const prizeTokens = parseAvailableTokens(prize.availableTokens);

  const transferToResult = await transferToUser(
    publicClient,
    account,
    chain,
    userAddress,
    prizeTokens
  );

  if (!transferToResult.success) {
    // Attempt refund
    console.error("Prize transfer failed, attempting refund...");
    const refundResult = await refundUser(
      publicClient,
      account,
      chain,
      userAddress,
      approvals
    );

    return NextResponse.json(
      {
        error: "Failed to transfer prize tokens to user",
        details: transferToResult.error,
        partiallyTransferred: transferToResult.transferred.map((t) => ({
          token: t.token,
          amount: t.balance.toString(),
        })),
        refundAttempted: true,
        refundSuccess: refundResult.success,
        refundHashes: refundResult.hashes,
      },
      { status: 500 }
    );
  }

  // 9. Update database atomically (tokenBalances + openedAt + freeOpen)
  const updateDb = db.transaction(() => {
    // Update tokenBalances (subtract transferred amounts)
    updateTokenBalances(db, transferToResult.transferred);

    // Update openedAt timestamp
    const updatePrize = db.prepare(
      "UPDATE prizes SET openedAt = @openedAt WHERE id = @id"
    );
    updatePrize.run({ id: prizeId, openedAt: Date.now() });

    // Record free open if applicable
    if (isFreeOpen) {
      recordFreeOpen(db, Number(fid));
    }
  });

  updateDb();

  // 10. Return success with transferred tokens
  return NextResponse.json({
    success: true,
    prizeId,
    freeOpen: isFreeOpen,
    transferred: transferToResult.transferred.map((t) => ({
      token: t.token,
      amount: t.balance.toString(),
    })),
    transactionHashes: {
      runesFromUser: transferFromResult.hashes,
      prizeToUser: transferToResult.hashes,
    },
  });
}
