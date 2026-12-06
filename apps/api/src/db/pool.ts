import pg from "pg";
import { config } from "../config.ts";

export function createPool(connectionString: string, max = 10): pg.Pool {
  return new pg.Pool({ connectionString, max });
}

export const pool = createPool(config.databaseUrl);
