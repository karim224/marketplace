import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { db } from "./index";

await migrate(db, { migrationsFolder: "./drizzle" });
// Ledger and audit rows can never be edited or removed; corrections are new rows.
await db.execute(sql`create or replace function forbid_change() returns trigger language plpgsql as $$ begin raise exception '% is append-only', tg_table_name; end $$`);
for (const t of ["transactions", "audit_logs"]) {
  await db.execute(sql.raw(`create or replace trigger ${t}_append_only before update or delete on ${t} for each row execute function forbid_change()`));
  await db.execute(sql.raw(`create or replace trigger ${t}_no_truncate before truncate on ${t} for each statement execute function forbid_change()`));
}
console.log("Database migrated");
process.exit(0);
