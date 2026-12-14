import { databasePath } from "../src/server/data-path.ts";
import {
  createSnapshot,
  snapshotDir,
} from "../src/server/durability/snapshots.ts";
import { join } from "node:path";

try {
  if (process.argv.length > 2)
    throw Error("Использование: node scripts/data-backup.mjs");
  const file = databasePath();
  const result = await createSnapshot(file);
  console.log(join(snapshotDir(file), result.name));
} catch (error) {
  console.error("Снимок не создан:", error.message);
  process.exitCode = 1;
}
