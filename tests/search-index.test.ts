import { test } from "node:test";
import assert from "node:assert/strict";
import {
  indexEntries,
  searchEntries,
} from "../src/components/studio/search-index";

test("Поиск учитывает отдельные слова, ё и прямой заголовок", () => {
  const index = indexEntries([
    {
      href: "/notes?id=1",
      title: "Лекция",
      category: "Заметка",
      text: "Ёж: граница данных",
    },
    {
      href: "/review?card=2",
      title: "Граница eж",
      category: "Карточка",
      text: "Другое",
    },
    {
      href: "/learn/test",
      title: "Ёж и граница",
      category: "Урок",
      text: "Пример",
    },
  ]);
  assert.deepEqual(
    searchEntries(index, "ГРАНИЦА   еж").map((r) => r.href),
    ["/learn/test", "/notes?id=1"],
  );
  assert.equal(searchEntries(index, "garbage").length, 0);
  assert.equal(searchEntries(index, "").length, 3);
});
