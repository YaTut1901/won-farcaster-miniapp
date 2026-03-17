import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getPrizesDb } from "~/lib/prizes/db";
import { createClient } from "@farcaster/quick-auth";
import { PrizeType } from "~/lib/gridMapping";
import { Statement } from "better-sqlite3";

export const runtime = "nodejs";

const bodySchema = z.object({
  map: z.number().int(),
  row: z.number().int().min(0).max(9),
  col: z.number().int().min(0).max(12),
});

let cachedPrizeQuery: Statement | null = null;

type PrizeQueryResult = { id: number; takenByFid: number; prizeType: PrizeType };

function getPrizeQueryStatement() {
  if (!cachedPrizeQuery) {
    const db = getPrizesDb();
    cachedPrizeQuery = db.prepare(
      "SELECT id, takenByFid, prizeType FROM prizes WHERE map = ? AND row = ? AND col = ? ORDER BY id DESC LIMIT 1"
    );
  }
  return cachedPrizeQuery;
}

export async function POST(request: NextRequest) {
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

  try {
    await client.verifyJwt({ token, domain });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "JWT verification failed", details: message },
      { status: 401 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { map, row, col } = parsed.data;

  const prize = getPrizeQueryStatement()?.get(map, row, col) as PrizeQueryResult | undefined;
  
  if (!prize) {
    return NextResponse.json({ available: false });
  }

  return NextResponse.json({
    available: prize.takenByFid === 0,
    id: prize.id,
    prizeType: prize.prizeType,
  });
}
