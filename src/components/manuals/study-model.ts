// Конечные учебные модели. Никакого разбора и выполнения пользовательского кода.
export function studyMode(workId: string) {
  switch (workId) {
    case "algorithms":
    case "cpp-11":
    case "cpp-project-11":
      return "argument";
    case "cpp-12":
    case "cpp-project-12":
      return "matrix";
    case "cpp-13":
    case "cpp-project-13":
      return "volume";
    case "cpp-14":
    case "cpp-project-14":
      return "copy";
    default:
      return null;
  }
}

export type Parameter = "value" | "reference" | "pointer";
export const argumentForms = {
  value: {
    declaration: "int n",
    action: "++n;",
    call: "add(x);",
    message:
      "Функция увеличила свою копию n. После возврата она исчезла; x не изменился.",
  },
  reference: {
    declaration: "int& n",
    action: "++n;",
    call: "add(x);",
    message:
      "n — второе имя x. Запись меняет исходное число, а не отдельную копию.",
  },
  pointer: {
    declaration: "int* n",
    action: "if (n) ++(*n);",
    call: "add(&x);",
    message:
      "Функция получила копию адреса. Запись через *n изменила исходное число.",
  },
} as const;

export function argumentExample(kind: Parameter) {
  const form = argumentForms[kind];
  return {
    ...form,
    after: kind === "value" ? 7 : 8,
    source: [
      "#include <iostream>",
      "void add(" + form.declaration + ") { " + form.action + " }",
      "int main() {",
      "    int x = 7;",
      "    " + form.call,
      "    std::cout << x << '\\n';",
      "}",
    ].join("\n"),
  };
}

export const matrixRows = 3;
export const rowCountChoices = [0, 1, 2, matrixRows] as const;
export type RowCount = (typeof rowCountChoices)[number];

export function matrixExample(created: RowCount) {
  // Именно учебная остановка, а не попытка исчерпать доступную память.
  return (
    String.raw`#include <iostream>
#include <new>

int main() {
    constexpr int limit = ` +
    created +
    String.raw`;
    int** rows = new (std::nothrow) int*[3]{};
    if (!rows) return 1;
    int made = 0;
    while (made < limit) {
        rows[made] = new (std::nothrow) int[2]{};
        if (!rows[made]) break;
        ++made;
    }
    while (made > 0) {
        --made;
        delete[] rows[made];
        std::cout << made << ' ';
    }
    delete[] rows;
    std::cout << "rows\n";
}`
  );
}

export function cleanupOrder(created: RowCount): (number | "rows")[] {
  return [
    ...Array.from({ length: created }, (_, i) => created - i - 1),
    "rows",
  ];
}

export function volumeAfter(level: number, requested: number) {
  const valid =
    Number.isInteger(requested) && requested >= 0 && requested <= 100;
  return { accepted: valid, level: valid ? requested : level };
}

type Block = { tag: string; value: number };
export type CopyStep = {
  line: string;
  note: string;
  slots: ReadonlyArray<Block | null>;
  released: readonly string[];
};
const A = { tag: "A", value: 4 },
  B = { tag: "B", value: 4 },
  C = { tag: "C", value: 0 },
  D = { tag: "D", value: 4 };
const B7 = { ...B, value: 7 },
  D2 = { ...D, value: 2 };
export const copyTrace: readonly CopyStep[] = [
  {
    line: "Pair a(4);",
    slots: [A, null, null],
    released: [],
    note: "Конструктор создаёт первый буфер. В клетке показано его первое число.",
  },
  {
    line: "Pair b(a);",
    slots: [A, B, null],
    released: [],
    note: "Конструктор копирования создаёт блок B. Значения совпадают, адреса различны.",
  },
  {
    line: "{ Pair c;",
    slots: [A, B, C],
    released: [],
    note: "Начался внутренний блок. У c уже есть собственная память со значением 0.",
  },
  {
    line: "c = b;",
    slots: [A, B, D],
    released: ["C"],
    note: "Это присваивание. Сначала готовим копию D, потом освобождаем старый блок C. Если выделение не удалось, старый блок не потерян.",
  },
  {
    line: "b.set(7);",
    slots: [A, B7, D],
    released: ["C"],
    note: "Изменился только B. При поверхностном копировании адресов запись могла бы затронуть сразу несколько объектов.",
  },
  {
    line: "c.set(2);",
    slots: [A, B7, D2],
    released: ["C"],
    note: "У c теперь 2. Сравни три значения и предскажи, чей деструктор сработает первым.",
  },
  {
    line: "}  // ~Pair() для c",
    slots: [A, B7, null],
    released: ["C", "D"],
    note: "Закончился внутренний блок. Деструктор c печатает 2 и освобождает D. Читать D больше нельзя.",
  },
  {
    line: "// выход из main: ~Pair() для b",
    slots: [A, null, null],
    released: ["C", "D", "B"],
    note: "Среди оставшихся объектов b был создан последним. Его деструктор печатает 7 и освобождает B.",
  },
  {
    line: "// выход из main: ~Pair() для a",
    slots: [null, null, null],
    released: ["C", "D", "B", "A"],
    note: "Последний деструктор печатает 4. Все четыре выделения, включая заменённый при присваивании буфер, получили ровно одно освобождение.",
  },
];
