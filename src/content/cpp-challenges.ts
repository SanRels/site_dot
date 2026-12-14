import { cppIndex } from "./cpp-index";

const exercise = (
  id: (typeof cppIndex)[number]["id"],
  prompt: string,
  starter: string,
  [sample, ...cases]: [[string, string], ...[string, string][]],
) => {
  const title = cppIndex.find((item) => item.id === id)!.title;
  const fixture = ([input, output]: [string, string]) => ({
    input: input + "\n",
    output: output + "\n",
  });
  return {
    id,
    title,
    prompt,
    starter,
    sample: fixture(sample),
    cases: cases.map(fixture),
  };
};

const program = (body: string, extra = "") =>
  "#include <iostream>\n" + extra + "\nint main() {\n" + body + "\n}\n";

export const challenges = [
  exercise(
    "split-seconds",
    "На входе неотрицательное целое число секунд до 10¹² включительно. Выведи через пробел число полных минут и оставшихся секунд, без ведущих нулей. Минут может быть больше 59.",
    program(
      "  long long seconds;\n  if (!(std::cin >> seconds)) return 1;\n  // Проверь и ровную минуту, и неполную.",
    ),
    [
      ["125", "2 5"],
      ["0", "0 0"],
      ["59", "0 59"],
      ["60", "1 0"],
      ["1000000000000", "16666666666 40"],
    ],
  ),
  exercise(
    "outside-band",
    "Целая влажность x от −1000 до 1000. Для значений вне 0…100 выведи ERROR, иначе для x < 30 — LOW, для x > 80 — HIGH, для остальных — OK. Сначала отдели повреждённые данные.",
    program(
      "  int x;\n  if (!(std::cin >> x)) return 1;\n  // Выведи ровно одну метку.",
    ),
    [
      ["80", "OK"],
      ["-1", "ERROR"],
      ["0", "LOW"],
      ["30", "OK"],
      ["81", "HIGH"],
      ["101", "ERROR"],
    ],
  ),
  exercise(
    "longest-run",
    "Ввод: N от 0 до 10 000, затем N кодов через пробел. Код 0 означает отказ, 1 — штатную работу. Выведи максимальное число нулей подряд. Если отказов не было, выведи 0.",
    program(
      "  int n;\n  if (!(std::cin >> n)) return 1;\n  int run = 0, best = 0;\n  // Обновляй рекорд и для серии в конце потока.",
    ),
    [
      ["7\n0 0 1 0 0 0 1", "3"],
      ["0", "0"],
      ["3\n1 1 1", "0"],
      ["4\n1 0 0 0", "3"],
      ["5\n0 1 0 1 0", "1"],
    ],
  ),
  exercise(
    "invert-bounds",
    "Прочитай две пары целых чисел из диапазона −10⁶…10⁶. Внутри каждой поставь меньшее значение первым, сохраняя порядок пар. Выведи каждую пару на своей строке через пробел. Отработай передачу по ссылке: автотесты проверяют вывод, но не способ решения.",
    "#include <iostream>\nvoid normalize(int& left, int& right) {\n  // Поменяй значения местами при необходимости.\n}\nint main() {\n  for (int i = 0; i < 2; ++i) {\n    int a, b;\n    if (!(std::cin >> a >> b)) return 1;\n    normalize(a, b);\n    std::cout << a << ' ' << b << '\\n';\n  }\n}\n",
    [
      ["3 1\n2 9", "1 3\n2 9"],
      ["0 0\n-1 -9", "0 0\n-9 -1"],
      ["8 2\n4 3", "2 8\n3 4"],
      ["-5 0\n0 -5", "-5 0\n-5 0"],
    ],
  ),
  exercise(
    "sample-span",
    "Прочитай N (0…10 000), затем N целых от −10¹² до 10¹². Выведи максимальное значение минус минимальное. Для пустого набора выведи EMPTY. Не добавляй к данным искусственный ноль при инициализации.",
    program(
      "  int n;\n  if (!(std::cin >> n)) return 1;\n  std::vector<long long> values(n);\n  for (auto& v : values) std::cin >> v;\n  // Сначала обработай случай n == 0.",
      "#include <vector>\n#include <algorithm>\n",
    ),
    [
      ["3\n70 72 69", "3"],
      ["0", "EMPTY"],
      ["1\n-9", "0"],
      ["4\n-3 -5 -8 -9", "6"],
      ["2\n1000000000000 -1000000000000", "2000000000000"],
    ],
  ),
  exercise(
    "most-frequent",
    "Прочитай N (1…10 000) и N целых номеров узлов от 1 до 10⁶. Выведи через пробел номер самого активного узла и число его событий. При равной частоте побеждает меньший номер.",
    program(
      "  int n;\n  if (!(std::cin >> n)) return 1;\n  std::map<int,int> counts;\n  // Сначала собери частоты, затем выбери победителя.",
      "#include <map>\n",
    ),
    [
      ["5\n9 2 9 2 7", "2 2"],
      ["1\n1000000", "1000000 1"],
      ["4\n1 9 9 9", "9 3"],
      ["3\n5 4 3", "3 1"],
    ],
  ),
  exercise(
    "first-at-least",
    "Ввод: размер N (0…100 000), порог x, затем N целых в неубывающем порядке. Все значения и x в пределах ±10⁶. Выведи индекс первого значения ≥ x, считая от нуля, или −1, если его нет. Попробуй сделать поиск за O(log N); тесты проверяют только результат.",
    program(
      "  int n, x;\n  if (!(std::cin >> n >> x)) return 1;\n  std::vector<int> a(n);\n  for (int& v : a) std::cin >> v;\n  // Исключи ситуацию, когда граница совпала с концом.",
      "#include <vector>\n#include <algorithm>\n",
    ),
    [
      ["5 7\n1 3 7 7 9", "2"],
      ["0 1", "-1"],
      ["3 10\n2 3 9", "-1"],
      ["3 -10\n-9 -8 -7", "0"],
      ["4 2\n-1 0 5 5", "2"],
    ],
  ),
  exercise(
    "restore-order",
    "Прочитай N (1…1000) пар «приоритет имя». Приоритет — целое от 0 до 100, имя — одно слово латиницей. Выведи имена через один пробел в порядке убывания приоритета. При равенстве сохрани исходный порядок.",
    program(
      "  int n;\n  if (!(std::cin >> n)) return 1;\n  std::vector<std::pair<int, std::string>> tasks(n);\n  for (auto& [rank, name] : tasks) std::cin >> rank >> name;\n  // Сравнивай только приоритет.",
      "#include <vector>\n#include <utility>\n#include <string>\n#include <algorithm>\n",
    ),
    [
      ["4\n1 c\n3 z\n3 a\n1 b", "z a c b"],
      ["1\n0 x", "x"],
      ["3\n7 b\n7 d\n7 a", "b d a"],
      ["3\n0 x\n100 y\n1 z", "y z x"],
    ],
  ),
];
