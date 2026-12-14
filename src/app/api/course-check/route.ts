import {
  courseBlocks,
  isCourseTrack,
  locateCourseBlock,
} from "@/content/course";
import { database } from "@/server/db";
import { body, endpoint, identifier, InputError, json } from "@/server/http";

const trackFor = (track: unknown) => {
  if (!isCourseTrack(track))
    throw new InputError("Неизвестное учебное направление");
  return track;
};

export const GET = endpoint((request) => {
  const track = trackFor(new URL(request.url).searchParams.get("track"));
  const validIds = new Set(courseBlocks(track).map(({ block }) => block.id));
  const results = database()
    .prepare(
      "SELECT blockId, attempts, passed FROM course_progress WHERE trackId=? ORDER BY updatedAt DESC",
    )
    .all(track)
    .filter(
      ({ blockId }) => typeof blockId === "string" && validIds.has(blockId),
    )
    .map(({ blockId, attempts, passed }) => ({
      blockId,
      attempts,
      passed: Boolean(passed),
    }));
  return json({ track, results });
});

export const POST = endpoint(async (request) => {
  const input = await body(request, 4096);
  const track = trackFor(input.track);
  const id = identifier(input.block);
  const selected = locateCourseBlock(track, id);
  if (!selected)
    throw new InputError("Блок не найден в выбранном направлении", 404);
  if (input.mode === "practice") {
    const exercise = selected.block.practice.verify;
    if (!exercise)
      throw new InputError("Для этого задания нет текстовой проверки", 404);
    const answer = input.answer;
    if (typeof answer !== "string" || answer.length > 500 || !answer.trim())
      throw new InputError("Введи короткий результат");
    const normalize = (text: string) =>
      text.normalize("NFKC").replace(/\r\n?/g, "\n").trim();
    const correct = exercise.expected.some(
      (option) => normalize(option) === normalize(answer),
    );
    return json({
      correct,
      explanation: correct
        ? exercise.explanation
        : "Пока не совпадает. Сверь исходные данные и формат результата; полная практика оценивается по критериям ниже.",
    });
  }
  if (input.mode !== undefined && input.mode !== "checks")
    throw new InputError("Неизвестный вид проверки");
  const choices = input.choices;
  const { checks, example } = selected.block;
  if (
    !Array.isArray(choices) ||
    choices.length !== checks.length ||
    !checks.length ||
    choices.some(
      (choice, i) =>
        !Number.isInteger(choice) ||
        choice < 0 ||
        choice >= checks[i].options.length,
    )
  )
    throw new InputError("Выбери один ответ на каждый вопрос");
  const correct = checks.map((check, i) => check.answer === choices[i]);
  const passed = correct.every(Boolean);
  database()
    .prepare(
      `INSERT INTO course_progress(blockId,trackId,attempts,passed,updatedAt) VALUES(?,?,1,?,?)
     ON CONFLICT(blockId) DO UPDATE SET attempts=attempts+1,passed=MAX(passed,excluded.passed),updatedAt=excluded.updatedAt
     WHERE course_progress.trackId=excluded.trackId`,
    )
    .run(id, track, Number(passed), new Date().toISOString());
  return json({
    passed,
    feedback: checks.map((check, i) => ({
      correct: correct[i],
      explanation: correct[i]
        ? check.why
        : `Пока нет. Сравни свой ответ с примером: ${example.result}`,
    })),
  });
});
