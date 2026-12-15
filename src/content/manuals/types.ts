export type ManualWork = {
  id: string;
  track: "cpp" | "frontend" | "devops";
  discipline: "algorithms" | "cpp-project" | "it" | "frontend" | "devops";
  order: number;
  title: string;
  source: { label: string; locator: string };
  prerequisites: string[];
  theory: string;
  example: { language: string; code: string };
  task: string;
  criteria: string[];
  questions: string[];
  hints: string[];
  extra?: { prompt: string; reference: string };
  /** Задание тренажёра, а не идентификатор университетской работы. */
  exerciseId?: string;
  independent?: {
    goal: string;
    workplace: string;
    tools: string;
    diagnostics: string[];
    summary: string;
    module: string;
    commands: string[];
  };
};
