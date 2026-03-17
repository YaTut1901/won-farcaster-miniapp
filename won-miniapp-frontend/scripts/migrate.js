import { pathToFileURL } from "url";
import { getPrizesDb } from "../src/lib/prizes/db.js";
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

export function migrate() {
  const DB_PATH = process.env.DB_PATH ?? "";
  console.info("[migrate] db path: ", DB_PATH);
  getPrizesDb();
  console.info("[migrate] db ensured at: ", DB_PATH);
}

if (import.meta.url === pathToFileURL(process.argv[1])?.href) {
  migrate();
}
