import { existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { databasePath, prepareDatabasePath } from "../src/server/data-path.ts";
import {
  createSnapshot,
  restoreSnapshot,
  snapshotDir,
} from "../src/server/durability/snapshots.ts";

// В следующем процессе Next загружает собственное окружение. Нельзя
// резервировать базу по умолчанию, если сайт откроет другую.
try {
  if (!process.env.ACADEMY_DB_PATH) {
    for (const name of [
      ".env.production.local",
      ".env.local",
      ".env.production",
      ".env",
    ]) {
      if (!existsSync(name)) continue;
      process.loadEnvFile(name);
      if (process.env.ACADEMY_DB_PATH) {
        throw Error(
          "Для нестандартной базы укажите ACADEMY_DB_PATH в окружении терминала, а не только в файле .env.",
        );
      }
    }
  }
  const migrate = process.argv[2] === "migrate";
  // На чистой установке файл впервые создаст обработчик состояния.
  // Нулевая база до загрузки схемы ещё не является снимком Dev Academy.
  const path = databasePath();
  const legacy =
    !process.env.ACADEMY_DB_PATH && existsSync(".data/academy.sqlite");
  const file =
    (migrate || process.argv[2] === "update") && (existsSync(path) || legacy)
      ? prepareDatabasePath()
      : path;
  if (process.argv[2] === "restore") {
    const name = process.argv[3];
    const source = name.includes("/") ? name : join(snapshotDir(file), name);
    console.log(await restoreSnapshot(source, file));
  } else if (existsSync(file)) {
    const db = new DatabaseSync(file, { readOnly: true, timeout: 5000 });
    let version;
    try {
      db.exec("PRAGMA trusted_schema = OFF; PRAGMA query_only = ON");
      version = Number(db.prepare("PRAGMA user_version").get().user_version);
      if (
        version === 0 &&
        db.prepare("SELECT 1 FROM sqlite_schema LIMIT 1").get()
      ) {
        throw Error("Неизвестный формат базы. Проверьте ACADEMY_DB_PATH.");
      }
      if (version > 4 || version < 0)
        throw Error("Эта версия приложения не поддерживает вашу базу данных.");
    } finally {
      db.close();
    }
    if (version > 0 && (!migrate || version < 4)) {
      const snapshot = await createSnapshot(file);
      console.log(
        "Резервная копия до изменения:",
        join(snapshotDir(file), snapshot.name),
      );
    }
  }
} catch (error) {
  console.error(
    "Не удалось подготовить локальные данные. Запуск или обновление отменены:",
    error.message,
  );
  process.exitCode = 1;
}
