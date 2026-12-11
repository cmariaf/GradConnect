import "./env";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDb, getDb } from "../src/db";

async function main() {
  console.log("Applying database migrations…");
  await migrate(getDb(), { migrationsFolder: "./drizzle" });
  console.log("✓ Database is up to date.");
  await closeDb();
}

main().catch(async (err) => {
  console.error("✗ Migration failed:", err);
  await closeDb();
  process.exit(1);
});
