export type SceneQuality = "auto" | "low" | "high";

/** Cap the number of GPU draw-buffer pixels in auto mode. On ordinary
 * displays the cap never makes the canvas blurrier than 1 CSS pixel. */
export function sceneDpr(
  quality: SceneQuality,
  width: number,
  height: number,
  deviceDpr: number,
) {
  const native = Number.isFinite(deviceDpr) ? Math.max(deviceDpr, 1) : 1;
  if (quality === "low") return 1;
  if (quality === "high") return Math.min(native, 2);
  const pixels = width * height;
  const budget =
    Number.isFinite(pixels) && pixels > 0
      ? Math.max(1, Math.sqrt(1_550_000 / pixels))
      : 1;
  return Math.min(native, 1.5, budget);
}
