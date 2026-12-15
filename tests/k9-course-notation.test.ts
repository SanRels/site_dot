import { test } from "node:test";
import assert from "node:assert/strict";
import { syntaxParts } from "../src/components/manuals/syntax";

test("Вопрос со ссылкой: модель выделяет цепочку операторов целиком, не меняет вопрос и не захватывает русскую часть", () => {
  const declaration = "int x{4}, y{9}; int& r = x; r = y; ++r;";
  const text = " Что стало с x?";
  assert.deepEqual(syntaxParts(declaration + text), [
    { kind: "code", value: declaration },
    { kind: "text", value: text },
  ]);
  assert.deepEqual(
    syntaxParts("После r = y; измени ++r.")
      .filter((x) => x.kind === "code")
      .map((x) => x.value),
    ["r = y;", "++r"],
  );
  for (const expression of [
    "std::cout << 7;",
    "for (int& n : stock) ++n;",
    "x < 1 || x > 8",
    "double x = 5 / 2;",
  ]) {
    assert.deepEqual(syntaxParts(expression), [
      { kind: "code", value: expression },
    ]);
  }
});

test("Выделение не исполняет HTML и сохраняет обычный текст, пробелы и переносы", () => {
  for (const text of [
    "Объявление int* p; не выполняет чтения.",
    "Слово принт, примерint x; не меняются.",
    "int x = 0;\nstd::cout << x;",
    "<script>const text = '<>'; </script>",
    "int x" + " ".repeat(5000) + "; русский хвост",
  ]) {
    assert.equal(
      syntaxParts(text)
        .map((x) => x.value)
        .join(""),
      text,
    );
  }
  assert.deepEqual(syntaxParts("примерint x;"), [
    { kind: "text", value: "примерint x;" },
  ]);
});
