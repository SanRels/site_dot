import type { DatabaseSync } from "node:sqlite";
import { manualWorks } from "../content/manuals";
import { checkpoints } from "../content/manuals/checkpoints";
import { cppCheckpoints } from "../content/manuals/cpp-checkpoints";
import { webCheckpoints } from "../content/manuals/web-checkpoints";
import { itSelfCheckpoints } from "../content/manuals/it-self-checkpoints";

const quizzes: Record<string, { answer: number; options: string[] }> = {
  ...checkpoints,
  ...cppCheckpoints,
  ...webCheckpoints,
  ...itSelfCheckpoints,
};
const journal = "mw_devops_journal";
const allowed = [...manualWorks.map((w) => "mw_" + w.id), journal];

export function manualProgress(db: DatabaseSync) {
  // В запрос поступают только ключи, вычисленные из поставляемой программы.
  // Не извлекаем черновики, прошлые ответы, настройки ОС или текст заметок.
  const rows = db
    .prepare(
      `SELECT key,
  CASE WHEN key=? AND json_type(value,'$.completed')='array'
    THEN json_array_length(value,'$.completed') END AS entries,
  CASE WHEN json_type(value,'$.attempts[#-1]')='integer'
    THEN json_extract(value,'$.attempts[#-1]') END AS last,
  json_type(value,'$.attempts[#-1]') AS kind,
  json_array_length(value,'$.attempts') AS tries
  FROM studio_state WHERE key IN (${allowed.map(() => "?").join(",")})`,
    )
    .all(journal, ...allowed);
  const byKey = new Map(rows.map((row) => [row.key, row]));
  let answered = 0,
    correct = 0;
  for (const work of manualWorks) {
    const row = byKey.get("mw_" + work.id);
    const q = quizzes[work.id];
    if (
      !q ||
      !row ||
      row.kind !== "integer" ||
      typeof row.last !== "number" ||
      typeof row.tries !== "number" ||
      row.tries > 1000 ||
      row.last < 0 ||
      row.last >= q.options.length
    )
      continue;
    answered++;
    if (row.last === q.answer) correct++;
  }
  const journalSize = byKey.get(journal)?.entries;
  const devopsIds = new Set(
    manualWorks.filter((w) => w.independent).map((w) => w.id),
  );
  const valid = new Set<string>();
  if (
    typeof journalSize === "number" &&
    journalSize > 0 &&
    journalSize <= 300
  ) {
    const completed = db
      .prepare(
        `SELECT json_extract(e.value,'$.id') AS id,json_extract(e.value,'$.date') AS date
     FROM studio_state AS s, json_each(s.value,'$.completed') AS e
     WHERE s.key=? AND e.type='object'`,
      )
      .all(journal);
    for (const { id, date } of completed) {
      if (
        typeof id === "string" &&
        devopsIds.has(id) &&
        typeof date === "string" &&
        Number.isFinite(Date.parse(date))
      )
        valid.add(id);
    }
  }
  return {
    total: manualWorks.length,
    answered,
    correct,
    confirmed: valid.size,
    devopsTotal: devopsIds.size,
  };
}
