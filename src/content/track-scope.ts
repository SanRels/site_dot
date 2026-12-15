import type { CourseTrack } from "./course/types";

export const courseTracks = ["cpp", "frontend", "devops"] as const;
export type { CourseTrack };
export const courseNames: Record<CourseTrack, string> = {
  cpp: "Программирование на C++",
  frontend: "Фронтенд-разработка",
  devops: "DevOps-инженерия",
};
export function isCourseTrack(value: unknown): value is CourseTrack {
  return (
    typeof value === "string" && courseTracks.some((track) => track === value)
  );
}
