export type Axis = "row" | "column";
export function flexGeometry(axis: Axis, compact: boolean) {
  // Three square tiles. Explicit equal lengths make the two axes comparable.
  const length = compact ? 98 : 150;
  const tile = 34;
  const gap = 8;
  const fit = Math.min(3, Math.floor((length + gap) / (tile + gap)));
  return {
    length,
    tile,
    gap,
    fit,
    lines: Math.ceil(3 / fit),
    width: axis === "row" ? length : 130,
    height: axis === "column" ? length : 130,
  };
}

export const fileCases = [
  { file: "index.html", feature: "Приветствие", target: false },
  { file: "about.html", feature: "Биография", target: true },
  { file: "friends.html", feature: "Добавление друга", target: false },
  { file: "hobbies.html", feature: "Галерея", target: false },
  { file: "group.html", feature: "Расписание", target: true },
  { file: "sps.html", feature: "Схема системы", target: false },
] as const;

export function markerRule(nested: boolean) {
  return nested ? ".ticket--closed" : ".ticket --closed";
}
