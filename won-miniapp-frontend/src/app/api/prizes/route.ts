import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getPrizesDb } from "~/lib/prizes/db";
import { verifyMessage } from "viem";
import { getSignMessage } from "~/lib/utils";
import { getNeynarClient } from "~/lib/neynar";
import { createClient } from "@farcaster/quick-auth";
import { cellTypeToPrizeType, gridMapping, PrizeRarity, PrizeType } from "~/lib/gridMapping";
import { getPrizeRarity, getPrizeTokens, TokenBalance } from "~/lib/prizeTokens";
import { serializeBigInt } from "~/lib/serializeBigInt";

export const runtime = "nodejs";

const cronToken = process.env.PRIZES_CRON_TOKEN;

type ClaimedPrize = {
  id: number;
  map: number;
  row: number;
  col: number;
  prizeType: PrizeType;
  prizeRarity: PrizeRarity;
};

export async function GET(request: NextRequest) {
  // Validate JWT to get user's FID
  const authHeader = request.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  
  if (!token) {
    return NextResponse.json(
      { error: "Authorization bearer token is required" },
      { status: 401 }
    );
  }

  const client = createClient();
  const domain = process.env.NEXT_PUBLIC_URL
    ? new URL(process.env.NEXT_PUBLIC_URL).host
    : "";

  let fid: string | number;
  try {
    const payload = await client.verifyJwt({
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

  const db = getPrizesDb();
  const select = db.prepare(
    "SELECT id, map, row, col, prizeType, prizeRarity FROM prizes WHERE takenByFid = @fid AND openedAt = 0 ORDER BY id DESC"
  );
  const prizes = select.all({ fid: Number(fid) }) as ClaimedPrize[];

  // Check if user has a free open available today
  const startOfDay = new Date();
  const startOfDayUTC = new Date(Date.UTC(startOfDay.getUTCFullYear(), startOfDay.getUTCMonth(), startOfDay.getUTCDate())).getTime();
  const freeOpenStmt = db.prepare(
    "SELECT COUNT(*) as count FROM freeOpens WHERE fid = ? AND openedAt >= ?"
  );
  const freeOpenResult = freeOpenStmt.get(Number(fid), startOfDayUTC) as { count: number };
  const freeOpenAvailable = freeOpenResult.count === 0;

  return NextResponse.json({ chests: prizes, freeOpenAvailable });
}

type InsertedPrize = {
  id: number;
  map: number;
  row: number;
  col: number;
  prizeType: PrizeType;
  prizeRarity: PrizeRarity;
  availableTokens: TokenBalance[];
};

const prizeBatchSchema = z.array(
  z.object({
    map: z.number().int(),
    amount: z.number().int().min(1),
  })
);

const prizeUpdateSchema = z.object({
  id: z.number().int(),
  meta: z.object({
    signature: z.string(),
    expires: z.string(),
    signer: z.string(),
  }),
});

const ROW_MAX = 9;
const COL_MAX = 12;
const CELLS_PER_MAP = (ROW_MAX + 1) * (COL_MAX + 1);

function randomRow(): number {
  return Math.floor(Math.random() * (ROW_MAX + 1));
}

function randomCol(): number {
  return Math.floor(Math.random() * (COL_MAX + 1));
}

function aggregateTokenBalances(prizes: InsertedPrize[]): Map<string, bigint> {
  const tokenSums = new Map<string, bigint>();
  
  for (const prize of prizes) {
    for (const { token, balance } of prize.availableTokens) {
      const current = tokenSums.get(token) ?? 0n;
      tokenSums.set(token, current + balance);
    }
  }
  
  return tokenSums;
}

function updateTokenBalances(db: ReturnType<typeof getPrizesDb>, tokenSums: Map<string, bigint>): void {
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

  // Sum up for each address in tokenSums
  for (const [address, balance] of tokenSums) {
    const current = existingMap.get(address) ?? 0n;
    existingMap.set(address, current + balance);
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
  if (!cronToken) {
    return NextResponse.json(
      { error: "Server missing PRIZES_CRON_TOKEN" },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (token !== cronToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = prizeBatchSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = getPrizesDb();
  const countStmt = db.prepare("SELECT COUNT(*) as count FROM prizes WHERE map = ? AND takenByFid = 0");
  const insert = db.prepare(
    "INSERT INTO prizes (map, row, col, takenByFid, prizeType, prizeRarity, availableTokens) VALUES (@map, @row, @col, 0, @prizeType, @prizeRarity, @availableTokens);"
  );

  const inserted: InsertedPrize[] = [];

  for (const { map, amount } of parsed.data) {
    const current = (countStmt.get(map) as { count: number }).count;
    const available = CELLS_PER_MAP - current;

    if (amount > available) {
      return NextResponse.json(
        {
          error: "Not enough free cells for map",
          map,
          requested: amount,
          available,
          capacity: CELLS_PER_MAP,
        },
        { status: 400 }
      );
    }

    const seen = new Set<string>();
    let attempts = 0;
    const maxAttempts = amount * 40;
    let insertedForMap = 0;

    while (insertedForMap < amount && attempts < maxAttempts) {
      attempts += 1;
      const row = randomRow();
      const col = randomCol();
      const cellType = gridMapping[`${row}-${col}`];
      const prizeType = cellTypeToPrizeType[cellType];
      const key = `${map}-${row}-${col}`;
      const rarity = getPrizeRarity();
      const availableTokens = await getPrizeTokens(prizeType, rarity);
      console.log("availableTokens", availableTokens);
      const availableTokensString = availableTokens.map(tb => `${tb.token},${tb.balance}`).join(",");
      if (seen.has(key)) continue;
      seen.add(key);

      const result = insert.run({ map, row, col, prizeType, prizeRarity: rarity, availableTokens: availableTokensString });
      if (result.changes === 1) {
        const last = db.prepare("SELECT last_insert_rowid() as id").get() as { id: number };
        const id = Number(last.id);
        inserted.push({ id, map, row, col, prizeType, prizeRarity: rarity, availableTokens });
        insertedForMap += 1;
      } else {
        continue;
      }
    }
  }

  // Calculate sum of each token from all inserted prizes and update tokenBalances
  const tokenSums = aggregateTokenBalances(inserted);
  updateTokenBalances(db, tokenSums);

  return NextResponse.json({ inserted: serializeBigInt(inserted) });
}

export async function PUT(request: NextRequest) {
  const json = await request.json().catch(() => null);
  
  const parsed = prizeUpdateSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  
  const { id, meta } = parsed.data;
  const { signature, expires, signer } = meta;

  const db = getPrizesDb();

  const select = db.prepare(
    "SELECT id, map, row, col, takenByFid FROM prizes WHERE id = @id"
  );
  const prize = select.get({ id }) as { id: number; map: number; row: number; col: number; takenByFid: number };

  if (!prize) {
    return NextResponse.json(
      { error: "Prize not found", id },
      { status: 404 }
    );
  }

  // 1. Validate JWT first (cheapest auth check)
  const authHeader = request.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) {
    return NextResponse.json(
      { error: "Authorization bearer token is required", id },
      { status: 401 }
    );
  }

  const client = createClient();
  const domain = process.env.NEXT_PUBLIC_URL
    ? new URL(process.env.NEXT_PUBLIC_URL).host : "";

  let fid: string | number;
  try {
    const payload = await client.verifyJwt({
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

  // 2. Then verify wallet signature
  const message = getSignMessage(prize, meta);

  const verified = await verifyMessage({
    address: signer as `0x${string}`,
    message,
    signature: signature as `0x${string}`,
  });

  if (!verified) {
    return NextResponse.json(
      { error: "Invalid signature", id },
      { status: 401 }
    );
  }

  const neynarClient = getNeynarClient();
  const usersResponse = await neynarClient.fetchBulkUsers({ fids: [Number(fid)] });
  if (usersResponse.users.length === 0) {
    return NextResponse.json(
      { error: "Provided Farcaster ID does not exist", fid },
      { status: 400 }
    );
  }

  const user = usersResponse.users[0];
  const allowed = new Set([...user.verified_addresses.eth_addresses.map(address => address.toLowerCase()), user.custody_address.toLowerCase()]);

  if (!allowed.has((signer as `0x${string}`).toLowerCase())) {
    return NextResponse.json(
      { error: "Provided address is not allowed to claim this prize", id, signer },
      { status: 403 }
    );
  }

  const expiresDate = new Date(expires).getTime();
  const now = Date.now();

  if (now > expiresDate) {
    return NextResponse.json(
      { error: "Signature expired", id, expires },
      { status: 401 }
    );
  }

  if (expiresDate - now > 60 * 1000) {
    return NextResponse.json(
      { error: "Signature deadline is set too far in the future", id, expires },
      { status: 401 }
    );
  }

  const upd = db.prepare(
    "UPDATE prizes SET takenByFid = @takenByFid WHERE id = @id AND takenByFid = 0"
  );
  const result = upd.run({ id, takenByFid: fid });

  if (result.changes === 0) {
    return NextResponse.json(
      { error: "Prize already taken", id },
      { status: 409 }
    );
  }

  return NextResponse.json({ updated: true, id, takenByFid: fid });
}
