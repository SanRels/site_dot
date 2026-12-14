import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { manualProgress } from "../src/server/manual-progress";
import { cppCheckpoints } from "../src/content/manuals/cpp-checkpoints";

test("Сводка читает только программу, учитывает последнюю попытку и не возвращает текст ученика", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE studio_state (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  );
  try {
    const empty = {
      total: 60,
      answered: 0,
      correct: 0,
      confirmed: 0,
      devopsTotal: 22,
    };
    assert.deepEqual(manualProgress(db), empty);
    const a = cppCheckpoints["cpp-11"].answer;
    const q = db.prepare("INSERT INTO studio_state VALUES(?,?)");
    const save = (k: string, v: object) => q.run(k, JSON.stringify(v));
    save("mw_cpp-11", { attempts: [a, (a + 1) % 3], draft: "PRIVATE" });
    save("mw_cpp-12", { attempts: [cppCheckpoints["cpp-12"].answer] });
    save("mw_frontend-01", { attempts: [false] });
    save("mw_it-03", { attempts: [9] });
    save("mw_nothing", { attempts: [a] });
    const first = { id: "devops-01", date: "2026-01-01" };
    save("mw_devops_journal", {
      completed: [
        first,
        first,
        "bad",
        { ...first, id: "devops-99" },
        { ...first, id: "devops-02", date: "" },
      ],
      os: "PRIVATE",
    });
    db.exec("PRAGMA query_only=ON");
    assert.deepEqual(manualProgress(db), {
      ...empty,
      answered: 2,
      correct: 1,
      confirmed: 1,
    });
  } finally {
    db.close();
  }
});
