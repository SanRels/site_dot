import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { courseTracks } from "../src/content/track-scope";
import { GET, POST, DELETE } from "../src/app/api/flashcards/route";
import { GET as backup, POST as restore } from "../src/app/api/backup/route";
import { database } from "../src/server/db";

const host = "127.0.0.1:3109",
  origin = "http://" + host;
const req = (
  resource: string,
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
) =>
  new Request(origin + "/api/" + resource, {
    headers: { host, origin, "content-type": "application/json" },
    method,
    body: JSON.stringify(data),
  });
const scopes = [...courseTracks, "personal"];
type Card = {
  id: string;
  trackId: string | null;
  front: string;
  back: string;
  streak: number;
};
const list = async (scope?: string): Promise<Card[]> => {
  const response = await GET(
    req("flashcards" + (scope ? "?track=" + scope : "")),
  );
  assert.equal(response.status, 200);
  return (await response.json()).cards;
};

test("Колоды: разделение, повторение, перенос JSON с метками и старые карточки без направления", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "academy-k9-cards-"));
  process.env.ACADEMY_DB_PATH = join(dir, "test.sqlite");
  t.after(() => {
    database().close();
    rmSync(dir, { recursive: true, force: true });
  });
  for (const scope of scopes) {
    const data = {
      track: scope === "personal" ? undefined : scope,
      front: "Вопрос: " + scope,
      back: "Ответ: " + scope,
    };
    assert.equal((await POST(req("flashcards", data))).status, 200);
  }
  assert.equal((await GET(req("flashcards?track=typo"))).status, 400);
  assert.equal(
    (
      await POST(
        req("flashcards", { track: "typo", front: "Вопрос", back: "Ответ" }),
      )
    ).status,
    400,
  );
  assert.equal((await list()).length, 4);
  for (const scope of scopes) {
    const [card, ...rest] = await list(scope);
    assert.deepEqual(rest, []);
    assert.equal(card.front, "Вопрос: " + scope);
    assert.equal(card.trackId, scope === "personal" ? null : scope);
    const review = (track: string) =>
      POST(
        req("flashcards", {
          id: card.id,
          action: "review",
          rating: "good",
          track,
        }),
      );
    for (const other of scopes.filter((s) => s !== scope))
      assert.equal((await review(other)).status, 404);
    assert.deepEqual(await list(scope), [card]);
    assert.equal((await review(scope)).status, 200);
    assert.equal((await list(scope))[0].streak, 1);
  }
  const before = await Promise.all(scopes.map(list));
  const payload = await (await backup(req("backup"))).json();
  const roundTrip = async (raw: string) => {
    const preview = await restore(
      req("backup", { action: "preview", backup: raw }),
    );
    assert.equal(preview.status, 200);
    const { token, summary } = await preview.json();
    assert.deepEqual(summary.cards, { add: 4, skip: 0 });
    const applied = await restore(
      req("backup", { action: "apply", backup: raw, token }),
    );
    assert.equal(applied.status, 200);
    assert.deepEqual((await applied.json()).summary.cards, summary.cards);
  };
  for (const card of payload.cards) {
    const result = await DELETE(
      req("flashcards?id=" + card.id, undefined, "DELETE"),
    );
    assert.deepEqual(await result.json(), { deleted: true });
  }
  assert.deepEqual(await list(), []);
  const corrupted = structuredClone(payload);
  corrupted.cards[0].trackId = "typo";
  assert.equal(
    (
      await restore(
        req("backup", { action: "preview", backup: JSON.stringify(corrupted) }),
      )
    ).status,
    400,
  );
  assert.deepEqual(await list(), []);
  const legacy = payload.cards.find((card: Card) => card.trackId === null);
  assert.ok(legacy);
  delete legacy.trackId;
  await roundTrip(JSON.stringify(payload));
  assert.deepEqual(await Promise.all(scopes.map(list)), before);
  assert.deepEqual(database().prepare("PRAGMA foreign_key_check").all(), []);
});
