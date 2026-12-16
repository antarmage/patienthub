import type { Pool } from "pg";
import { readClientInstallation, type Installation } from "@workspace/api-zod/client-installation";
import { logger } from "./lib/logger";

export const installation = readClientInstallation(process.env.CLIENT_INSTALLATION_CONFIG);

export async function ensureInstallationIdentity(pool: Pool, config: Installation): Promise<void> {
  const identity = config.client;
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(84722, 1)");
    if (!identity) {
      const { rows } = await client.query<{ present: string | null }>("SELECT to_regclass('client_installation_identity')::text AS present");
      if (rows[0].present && (await client.query("SELECT 1 FROM client_installation_identity LIMIT 1")).rowCount) {
        throw new Error("This database is bound to a client. CLIENT_INSTALLATION_CONFIG is required.");
      }
      await client.query("COMMIT");
      return;
    }
    await client.query(`CREATE TABLE IF NOT EXISTS client_installation_identity (
      singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
      client_id text NOT NULL,
      branch_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    const { rows } = await client.query<{ client_id: string; branch_id: string }>(
      "SELECT client_id, branch_id FROM client_installation_identity WHERE singleton=true FOR UPDATE",
    );
    if (rows.length) {
      if (rows[0].client_id !== identity.clientId || rows[0].branch_id !== identity.branch.id) {
        throw new Error("Client/branch identity does not match this database. Use the client's dedicated database.");
      }
    } else {
      for (const table of ["patients", "users", "appointments"] as const) {
        const exists = await client.query<{ present: string | null }>("SELECT to_regclass($1)::text AS present", [table]);
        if (exists.rows[0].present && (await client.query(`SELECT 1 FROM ${table} LIMIT 1`)).rowCount) {
          throw new Error("Cannot initialise a client installation on a populated, unbound database. Existing clinic data requires an explicit migration.");
        }
      }
      await client.query("INSERT INTO client_installation_identity(client_id,branch_id) VALUES($1,$2)", [identity.clientId, identity.branch.id]);
    }
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); }
    catch (rollbackError) {
      discard = true;
      logger.error({ errorType: rollbackError instanceof Error ? rollbackError.name : "Unknown" }, "Client identity rollback failed");
    }
    throw error;
  } finally { client.release(discard); }
}
