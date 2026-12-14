import { workshops5 } from "./project-path5";

export type Kit = {
  level: "Начальный" | "Средний" | "Углублённый";
  prerequisites: string[];
  plan: string[];
  hints: string[];
  files: Record<string, string>;
};

export const kits: Record<string, Kit> = {
  "cpp-readings": {
    level: "Начальный",
    prerequisites: ["cpp-files", "cpp-streak", "cpp-cmake-test"],
    plan: [
      "Вход: по одному целому от −1000 до 1000 на строку. Пустая строка, лишний токен и выход за диапазон недопустимы. Номер отбракованной строки отправляй в stderr.",
      "Выход: количество принятых значений, минимум и максимум через пробел либо EMPTY. На данных из sample.txt ожидается 3 69 72 и одна ошибка в строке 2.",
      "Сначала реализуй обновление состояния без файлов. Затем читай поток построчно, чтобы одна ошибка не останавливала обработку следующих записей. Сохрани тесты для нулей и отрицательной серии.",
    ],
    hints: [
      "Задай первый минимум и максимум из первого принятого числа, не из нуля.",
      "Проверь, что после числа в отдельном std::istringstream нельзя извлечь второй токен. Увеличивай счётчик только после всех проверок.",
    ],
    files: {
      "sample.txt": "70\nошибка\n72\n69\n",
      "main.cpp": `#include <iostream>
#include <sstream>
#include <string>
struct Stats {
  int count = 0, low = 0, high = 0;
  void add(int x); // Реализуй обновление границ.
};
int main() {
  Stats stats;
  std::string line;
  while (std::getline(std::cin, line)) {
    // Проверь одну строку и передай число в stats.add.
  }
  if (!stats.count) std::cout << "EMPTY\\n";
  // Напечатай сводку непустой серии.
}
`,
      "CMakeLists.txt":
        "cmake_minimum_required(VERSION 3.16)\nproject(Readings LANGUAGES CXX)\nadd_executable(readings main.cpp)\ntarget_compile_features(readings PRIVATE cxx_std_17)\n",
    },
  },
  "web-catalog": {
    level: "Начальный",
    prerequisites: ["web-list-state", "web-layout", "web-events"],
    plan: [
      "Соедини три файла в песочнице. Покажи карточки из items и оставь массив неизменным при работе с фильтром.",
      "Проверь запрос «Книга», затем «нет», затем сброс. Сравни число реальных карточек с объявленным количеством: ожидаются 1, 0 и 3.",
      "Попробуй длинное название без пробелов. Добавь сохранение строки поиска только в собственном приложении, где доступно хранилище браузера.",
    ],
    hints: [
      "Раздели выбор данных и обновление DOM на две функции. Не удаляй товары из исходного массива.",
      "При сбросе очисти поле, явно вызови отрисовку, затем верни фокус в поиск.",
    ],
    files: {
      "index.html":
        '<main>\n  <h1>Книжная полка</h1>\n  <label for="q">Поиск по названию</label>\n  <input id="q" type="search">\n  <button type="button" id="clear">Сбросить</button>\n  <p role="status"></p>\n  <section class="list" aria-label="Результаты"></section>\n</main>',
      "style.css":
        "body {font: 1rem system-ui; margin: 1rem}\n.list {display: grid; gap: 1rem}\narticle {overflow-wrap: anywhere}\n",
      "script.js":
        'const items = ["Книга о море", "Атлас гор", "История науки"];\nconst query = document.querySelector("#q");\nfunction render() {\n  // Получи массив совпадений, создай карточки и обнови счётчик.\n}\nquery.addEventListener("input", render);\nrender();',
    },
  },
  "ops-stack": {
    level: "Средний",
    prerequisites: [
      "ops-compose",
      "ops-compose-isolation",
      "ops-backup-restore",
    ],
    plan: [
      "В отдельном учебном каталоге опиши два локально собранных образа. Договорись о портах и HTTP-контракте до сборки. Образ приложения должен уметь записывать тестовый текст в /data и читать его после перезапуска.",
      "В стартовой конфигурации хост видит только прокси. Направь запросы /api/ на app:8080 внутри сети. Используй непривилегированные процессы, добавь проверки готовности по реальной операции и проверь compose config до запуска.",
      "Запиши контрольную строку, зафиксируй ответ и пересоздай только приложение в тестовом окружении. Для резервирования сначала останови запись. Восстанови в новый тестовый том, не заменяя исходный.",
    ],
    hints: [
      "Внутри прокси адрес localhost означает сам прокси, не соседнее приложение.",
      "Если данные исчезли, сравни фактический путь записи с точкой монтирования. Проверь права пользователя контейнера на каталог.",
    ],
    files: {
      "compose.yaml": `services:
  app:
    build: ./app
    volumes:
      - records:/data
    networks: [private]
  proxy:
    build: ./proxy
    ports:
      - "127.0.0.1:8088:8080"
    networks: [edge, private]
volumes:
  records: {}
networks:
  edge: {}
  private:
    internal: true
`,
      "checks.md":
        "# Учебный прогон\n\nВерсии инструментов и образов:\nАдрес прокси:\nТестовая запись:\nОтвет до перезапуска:\nОтвет после восстановления:\nПричина расхождения и исправление:\n",
    },
  },
  ...Object.fromEntries(workshops5.map(({ project, kit }) => [project.id, kit])),
  "capstone-telemetry": {
    level: "Углублённый",
    prerequisites: [
      "cpp-files",
      "cpp-aggregate",
      "cpp-test-boundary",
      "web-fetch",
      "web-react-boundary",
      "ops-ci-artifact",
      "ops-compose-isolation",
      "ops-monitoring",
      "ops-backup-restore",
    ],
    plan: [
      "Архитектура: readings.csv → импортёр C++17 → SQLite ← локальный HTTP-сервис C++ → обратный прокси → веб-интерфейс. Зафиксируй версию схемы и формат ошибок в README. Для каждой части создай отдельную ветку Git и коммит с проверкой.",
      "Договор: одна запись — id,device,value. Первое поле — уникальное положительное целое, второе — имя из латинских букв, третье — целая влажность 0…100. Заголовка нет. Некорректные строки пропускай с номером в журнале. Повтор id не должен дублировать данные. Подготовленные SQL-запросы и транзакция на загрузку отделяют чтение от хранения.",
      "Сгруппируй строки по device. На каждую группу верни device, count, min, max, mean и alerts. Тревога возникает строго выше 80. Для среднего дели вещественную сумму на число наблюдений. Нельзя смешивать датчики или вводить нулевой минимум. Сначала напиши модульный тест на данные readings.csv.",
      "GET /api/v1/summary возвращает HTTP 200 и массив объектов JSON. Для пустого набора верни [], для недоступной базы — 503 и безопасное сообщение. Подключи выбранную локальную HTTP-библиотеку в CMake и зафиксируй версию. Не создавай собственный разборщик HTTP. Проверяй маршруты интеграционными тестами, не строками логов.",
      "Во фронтенде свяжи кнопку обновления с запросом. Проверь статус HTTP и форму данных, выведи таблицу и график средних с подписанными шкалами. Предусмотри загрузку, отсутствие данных, ошибку и повтор. Кнопка доступна с клавиатуры. Сравни числовую таблицу и график с контрольной сводкой.",
      "В локальном Compose вынеси базу в том, опубликуй только прокси на 127.0.0.1. Один контейнер обслуживает приложение и импорт по очереди, чтобы не потерять запись. Запрети сборке включать БД, токены и журналы. CI на чистой копии должен собрать приложение, запустить CTest, проверить API и проверить интерфейс. Не выкладывай сервис в интернет.",
      "Наблюдаемость: считай принятые и отклонённые строки, ошибки запросов и время ответа. Для каждой загрузки пиши идентификатор операции и агрегированные числа, не исходное содержимое. Докажи, что повторная загрузка того же файла не меняет статистику. Смоделируй в отдельном стенде пропажу базы: ошибка 503 не должна выглядеть как пустая таблица.",
      "Сохрани согласованный снимок SQLite через механизм резервирования. Открой его отдельно и сравни ответ API до и после. Приложи команды запуска, тесты, диаграмму, разные сценарии отказа и план отката версии. Финальная демонстрация начинается с пустой тестовой базы и заканчивается восстановлением.",
    ],
    hints: [
      "Начни с двух измерений одного прибора: 80 и 81. Проверь границу тревоги отдельно от среднего, которое должно иметь дробную часть.",
      "В SQLite пригодятся GROUP BY device, AVG(value) и SUM(CASE WHEN value > 80 THEN 1 ELSE 0 END). Проверяй строку до записи; дубликат определяет id, а не температура или имя.",
      "Если API верно отдаёт оба узла, но один исчезает с экрана, проверь ключи строк и сброс старой таблицы. Если после обновления объём растёт, проверь первичный ключ при повторном импорте.",
    ],
    files: {
      "readings.csv":
        "1,north,80\n2,north,81\n3,south,0\n4,south,100\n5,north,ошибка\n2,north,81\n",
      "schema.sql":
        "CREATE TABLE readings (\n  id INTEGER PRIMARY KEY CHECK (id > 0),\n  device TEXT NOT NULL,\n  value INTEGER NOT NULL CHECK (value BETWEEN 0 AND 100)\n) STRICT;\n",
      "service.cpp": `#include <map>
#include <string>
struct Summary {
  int min = 100, max = 0;
  long long sum = 0, count = 0, alerts = 0;
  void add(int value); // Принимать только проверенные измерения.
};
using Groups = std::map<std::string, Summary>;
// Раздели разбор CSV, транзакцию, агрегацию и обработчик HTTP.
`,
      "index.html":
        '<main>\n  <h1>Влажность по узлам</h1>\n  <button type="button" id="load">Обновить</button>\n  <p role="status"></p>\n  <table><caption>Измерения</caption><tbody></tbody></table>\n</main>\n<script src="app.js" defer></script>',
      "app.js":
        'async function requestSummary() {\n  const response = await fetch("/api/v1/summary");\n  if (!response.ok) throw new Error("HTTP " + response.status);\n  return response.json();\n}\n// Добавь валидацию и обработчик обновления в собственном приложении.\n',
      "summary.json": "[]",
      "evidence.md":
        "# Приёмка\n\nИдентификатор сборки и версии зависимостей:\nМатрица тестов: ввод / ожидаемый ответ / факт:\nНеверная запись и повторный импорт:\nЗапрос при отключённой тестовой БД:\nПроверка отображения на телефоне:\nМетрики и пример журнала:\nСверка после восстановления:\n",
    },
  },
};

// Data-only independent check for a fixed fixture: never evaluate user code,
// contact the learner's API or treat the result as proof of a working service.
export function checkSummary(raw: string): string[] {
  let records: unknown;
  if (raw.length > 64000)
    return ["Для проверки достаточно ответа на контрольный набор."];
  try {
    records = JSON.parse(raw);
  } catch {
    return [
      "Не удалось прочитать JSON. Нужен массив объектов с ключами в двойных кавычках.",
    ];
  }
  if (!Array.isArray(records) || records.length !== 2)
    return [
      "В контрольной выборке два разных устройства. Верни ровно по одной строке на каждое.",
    ];
  const errors: string[] = [];
  for (const [device, min, max] of [
    ["north", 80, 81],
    ["south", 0, 100],
  ] as const) {
    const row = records.find((r) => r?.device === device);
    if (!row) {
      errors.push(
        "Нет записи устройства " + device + ". Проверь ключ группировки.",
      );
      continue;
    }
    if (row.count !== 2)
      errors.push(
        device + ": сверь обработку повреждённых строк и повторяющихся id.",
      );
    if (row.min !== min || row.max !== max)
      errors.push(
        device +
          ": границы не совпали. Включай ноль и не добавляй фиктивные измерения.",
      );
    if (row.mean !== (min + max) / 2)
      errors.push(device + ": проверь деление до округления и тип числа.");
    if (row.alerts !== 1)
      errors.push(device + ": тревога только при значении строго выше 80.");
  }
  return errors;
}
