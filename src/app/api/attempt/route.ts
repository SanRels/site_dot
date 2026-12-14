import { tracks } from '../../../content/catalog';
import { database } from '../../../server/db';
import { body, endpoint, identifier, json, InputError } from '../../../server/http';
export const POST = endpoint(async request => {
  const data = await body(request, 4096);
  const trackId = identifier(data.trackId), lessonId = identifier(data.lessonId);
  const lesson = tracks.find(track => track.id === trackId)?.lessons.find(item => item.id === lessonId);
  if (!lesson) throw new InputError('Урок не найден', 404);
  const choice = data.choice;
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= lesson.exercise.choices.length) throw new InputError('Некорректный вариант ответа');
  const correct = choice === lesson.exercise.answer;
  database().prepare('INSERT INTO attempts(trackId,lessonId,choice,correct) VALUES(?,?,?,?)').run(trackId,lessonId,choice,Number(correct));
  return json({ correct, explanation: correct ? lesson.exercise.explanation : 'Пока неверно. Сверь ответ с примером и воспользуйся подсказкой.' });
});
