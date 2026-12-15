import { modules as cpp } from "./cpp";
import { modules as frontend } from "./frontend";
import { modules as devops } from "./devops";
import type { CourseModule, CourseTrack } from "./types";
import { isCourseTrack } from "../track-scope";
export { courseTracks, courseNames, isCourseTrack } from "../track-scope";
export type { CourseTrack };

const catalog: Record<CourseTrack, CourseModule[]> = { cpp, frontend, devops };

export function modulesFor(track: CourseTrack) {
  return catalog[track];
}
export function courseHref(
  track: CourseTrack,
  moduleId?: string,
  blockId?: string,
) {
  return ["/course", track, moduleId, blockId].filter(Boolean).join("/");
}
export function courseBlocks(track: CourseTrack) {
  return catalog[track].flatMap((module) =>
    module.blocks.map((block) => ({
      module,
      block,
      href: courseHref(track, module.id, block.id),
    })),
  );
}
export function locateCourseBlock(track: unknown, blockId: unknown) {
  if (!isCourseTrack(track) || typeof blockId !== "string") return;
  const items = courseBlocks(track);
  const position = items.findIndex(({ block }) => block.id === blockId);
  if (position === -1) return;
  return { ...items[position], position };
}
export function validCourseRoute(route: string) {
  if (route === "/course") return true;
  const [empty, root, track, moduleId, blockId, tail] = route.split("/");
  if (empty || root !== "course" || !isCourseTrack(track) || tail !== undefined)
    return false;
  if (moduleId === undefined) return true;
  const selectedModule = modulesFor(track).find((item) => item.id === moduleId);
  return (
    !!selectedModule &&
    (blockId === undefined ||
      selectedModule.blocks.some(({ id }) => id === blockId))
  );
}
