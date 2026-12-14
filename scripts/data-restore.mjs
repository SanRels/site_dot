import { databasePath } from "../src/server/data-path.ts";
import {
  restoreSnapshot,
  snapshotDir,
} from "../src/server/durability/snapshots.ts";
import { join } from "node:path";

try {
  const [, , name, target, ...extra] = process.argv;
  if (!name || extra.length)
    throw Error(
      "Использование: node scripts/data-restore.mjs <снимок.sqlite> [новая-база.sqlite]",
    );
  const live = databasePath();
  const source = name.includes("/") ? name : join(snapshotDir(live), name);
  const recovered = await restoreSnapshot(source, live, target);
  console.log(
    "Копия проверена и восстановлена в новый файл. Исходная база не изменена.",
  );
  console.log(
    "Остановите сервер перед переключением. При следующем запуске укажите в ACADEMY_DB_PATH путь:",
  );
  console.log(recovered);
} catch (error) {
  console.error("Восстановление не выполнено:", error.message);
  process.exitCode = 1;
}
