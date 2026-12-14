/** Блоки принадлежат только одному модулю. Последовательность массивов задаёт
 * предпосылки внутри направления. Идентификаторы не зависят от позиции модуля,
 * прокрутки, текста вопроса и не должны переиспользоваться для другой темы. */
export type CourseTrack = "cpp" | "frontend" | "devops";
export type CourseVisual =
  | "cpp-memory"
  | "cpp-arrays"
  | "web-box"
  | "web-flex"
  | "web-grid"
  | "network-path";

export type CourseCheck = {
  question: string;
  options: string[];
  /** Номер правильного ответа, начиная с нуля. */
  answer: number;
  why: string;
};

export type Block = {
  id: string;
  title: string;
  goal: string;
  intro?: string;
  term?: string;
  theory: string[];
  example: { language: string; code: string; steps: string[]; result: string };
  checks: CourseCheck[];
  practice: {
    task: string;
    hints: string[];
    criteria: string[];
    /** Разбор тренировки, не решение варианта из методички. */
    solution: string;
    /** Проверяется только однозначный результат. Не заменяет запуск кода и защиту. */
    verify?: { prompt: string; expected: string[]; explanation: string };
  };
  mistakes: string[];
  /** Только проверенные работы того же направления, без межкурсовых переходов. */
  workIds?: string[];
  visual?: CourseVisual;
};

export type CourseModule = {
  id: string;
  track: CourseTrack;
  title: string;
  goal: string;
  blocks: Block[];
  sources?: { title: string; url: string }[];
  /** Явное обоснование междисциплинарного примера, если он необходим. */
  note?: string;
};
