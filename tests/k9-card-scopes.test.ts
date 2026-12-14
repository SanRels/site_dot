import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  GET as cards,
  POST as writeCard,
} from "../src/app/api/flashcards/route";
import {
  GET as exportCopy,
  POST as importCopy,
} from "../src/app/api/backup/route";
import { database } from "../src/server/db";

const base = "http://127.0.0.1:3973";
const host = { host: new URL(base).host };
const get = (path: string) => new Request(base + path, { headers: host });
const post = (path: string, value: unknown) =>
  new Request(base + path, {
    method: "POST",
    headers: { ...host, origin: base, "content-type": "application/json" },
    body: JSON.stringify(value),
  });
test("Карточки DevOps, Frontend, C++ и прежняя личная колода изолированы; JSON сохраняет направление", async () => {
  const temp = mkdtempSync(join(tmpdir(), "academy-k9-cards-"));
  process.env.ACADEMY_DB_PATH = join(temp, "test.sqlite");
  try {
    const labels = {
      cpp: "Параметр",
      frontend: "Отступ",
      devops: "Служба",
      personal: "Личная",
    };
    for (const [track, front] of Object.entries(labels)) {
      const result = await writeCard(
        post("/api/flashcards", { track, front, back: "Проверка изоляции" }),
      );
      assert.equal(result.status, 200);
    }
    const ids: string[] = [];
    for (const [track, front] of Object.entries(labels)) {
      const list = await (
        await cards(get("/api/flashcards?track=" + track))
      ).json();
      assert.equal(list.cards.length, 1);
      const [card] = list.cards;
      assert.equal(card.front, front);
      assert.equal(card.trackId, track === "personal" ? null : track);
      ids.push(card.id);
    }
    assert.equal(
      (
        await writeCard(
          post("/api/flashcards", {
            track: "devops",
            id: ids[1],
            action: "review",
            rating: "good",
          }),
        )
      ).status,
      404,
    );
    assert.equal(
      (await cards(get("/api/flashcards?track=unexpected"))).status,
      400,
    );
    const copy = await (await exportCopy(get("/api/backup"))).json();
    copy.cards = copy.cards.filter(
      (card: { trackId: string | null }) => card.trackId === "devops",
    );
    copy.cards[0].id = "copied-and-scoped";
    const raw = JSON.stringify(copy);
    const p = await (
      await importCopy(post("/api/backup", { backup: raw, action: "preview" }))
    ).json();
    assert.equal(p.summary.cards.add, 1);
    assert.equal(
      (
        await importCopy(
          post("/api/backup", { backup: raw, action: "apply", token: p.token }),
        )
      ).status,
      200,
    );
    assert.equal(
      (await (await cards(get("/api/flashcards?track=devops"))).json()).cards
        .length,
      2,
    );
    assert.equal(
      (await (await cards(get("/api/flashcards?track=frontend"))).json()).cards
        .length,
      1,
    );
    assert.equal(
      database()
        .prepare("SELECT trackId FROM card_tracks WHERE cardId=?")
        .get("copied-and-scoped")?.trackId,
      "devops",
    );
  } finally {
    database().close();
    delete process.env.ACADEMY_DB_PATH;
    rmSync(temp, { recursive: true, force: true });
  }
});
