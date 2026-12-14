import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { POST } from "../src/app/api/backup/route";
import { database } from "../src/server/db";

test("Импорт JSON сохраняет местный выбор по Ollama и не переносит согласие", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "academy-consent-"));
  const previous = process.env.ACADEMY_DB_PATH;
  process.env.ACADEMY_DB_PATH = join(root, "safe.sqlite");
  const db = database();
  t.after(() => {
    db.close();
    if (previous === undefined) delete process.env.ACADEMY_DB_PATH;
    else process.env.ACADEMY_DB_PATH = previous;
    rmSync(root, { recursive: true, force: true });
  });
  const origin = "http://127.0.0.1:3109";
  const backup = JSON.stringify({
    version: 1,
    notes: [],
    cards: [],
    attempts: [],
    settings: [
      { key: "localMentorEnabled", value: "true" },
      { key: "mentorHistory", value: "true" },
      { key: "theme", value: '"dark"' },
    ],
  });
  async function restore(token?: string) {
    const response = await POST(
      new Request(origin + "/api/backup", {
        method: "POST",
        headers: {
          origin,
          host: "127.0.0.1:3109",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: token ? "apply" : "preview",
          backup,
          token,
        }),
      }),
    );
    assert.equal(response.status, 200);
    return response.json();
  }
  const settings = () =>
    Object.fromEntries(
      db
        .prepare("SELECT key,value FROM settings")
        .all()
        .map((row) => [row.key, row.value]),
    );
  const first = await restore();
  assert.deepEqual(first.summary.settings, { add: 1, skip: 2 });
  assert.deepEqual(settings(), {});
  const applied = await restore(first.token);
  assert.deepEqual(first.summary, applied.summary);
  assert.deepEqual(settings(), { theme: '"dark"' });
  db.exec(
    "INSERT INTO settings VALUES ('localMentorEnabled','false'),('mentorHistory','false')",
  );
  const again = await restore();
  assert.deepEqual((await restore(again.token)).summary.settings, {
    add: 0,
    skip: 3,
  });
  assert.deepEqual(settings(), {
    theme: '"dark"',
    localMentorEnabled: "false",
    mentorHistory: "false",
  });
});
