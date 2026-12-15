import {
  CourseHome,
  CourseLesson,
  CourseMap,
  CourseOverview,
} from "@/components/course/Course";
import {
  courseBlocks,
  courseNames,
  courseTracks,
  isCourseTrack,
  locateCourseBlock,
  modulesFor,
} from "@/content/course";
import { notFound } from "next/navigation";
import { Manuals } from "@/components/manuals/Manuals";
import { subjects, worksOf } from "@/content/manuals";
import { tracks } from "@/content/catalog";
import {
  Dashboard,
  Roadmap,
  LessonView,
  Practice,
  Projects,
  Progress,
  Search,
} from "@/components/studio/Learning";
import { Notes, Settings, Review, Mentor } from "@/components/studio/Tools";
import Sandbox from "@/components/playground/Sandbox";
import MentorDock from "@/components/mentor/MentorDock";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const [route, trackId, lessonId] = path;
  if (route === "course") {
    if (path.length === 1) return <CourseHome />;
    if (!isCourseTrack(trackId) || path.length > 4) notFound();
    if (path.length === 2) return <CourseMap track={trackId} key={trackId} />;
    const selectedModule = modulesFor(trackId).find(
      ({ id }) => id === lessonId,
    );
    if (!selectedModule) notFound();
    if (path.length === 3)
      return (
        <CourseMap
          track={trackId}
          module={selectedModule}
          key={selectedModule.id}
        />
      );
    const entry = locateCourseBlock(trackId, path[3]);
    if (!entry || entry.module.id !== selectedModule.id) notFound();
    return (
      <CourseLesson
        track={trackId}
        entry={entry}
        key={entry.block.id}
        mentor={(content) => (
          <MentorDock
            track={trackId}
            lessonId={entry.block.id}
            title={entry.block.title}
            module={entry.module.title}
            task={entry.block.practice.task}
            theory={entry.block.theory}
          >
            {content}
          </MentorDock>
        )}
      />
    );
  }
  if (route === "manuals") {
    if (path.length === 1) return <Manuals />;
    const track = tracks.find((t) => t.id === trackId);
    if (!track || path.length > 4) notFound();
    if (path.length === 2) return <Manuals track={track.id} />;
    const subject = subjects.find(
      (s) => s.id === lessonId && s.track === track.id,
    );
    if (!subject) notFound();
    if (path.length === 3)
      return <Manuals track={track.id} subject={subject} key={subject.id} />;
    const work = worksOf(subject).find((w) => w.id === path[3]);
    if (!work) notFound();
    return (
      <MentorDock
        track={track.id}
        lessonId={work.id}
        title={work.title}
        module={subject.title}
        task={work.task}
        theory={[work.theory]}
        key={work.id}
      >
        <Manuals track={track.id} subject={subject} work={work} />
      </MentorDock>
    );
  }
  if (route === "learn" && trackId && path.length <= 3) {
    const track = tracks.find((t) => t.id === trackId);
    if (!track) notFound();
    if (!lessonId) return <Roadmap track={track} />;
    const lesson = track.lessons.find((l) => l.id === lessonId);
    if (!lesson) notFound();
    return (
      <MentorDock
        track={track.id}
        lessonId={lesson.id}
        title={lesson.title}
        module="Справочник"
        task={lesson.exercise.prompt}
        theory={[lesson.body]}
        key={lesson.id}
      >
        <LessonView track={track} lesson={lesson} />
      </MentorDock>
    );
  }
  if (path.length > 1) notFound();
  switch (route) {
    case undefined:
      return <Dashboard />;
    case "learn":
      return <Dashboard coursesOnly />;
    case "sandbox":
      return (
        <div className="stack">
          <h1 className="sandboxTitle">Песочница</h1>
          <div className="sandboxFrame">
            <Sandbox />
          </div>
        </div>
      );
    case "practice":
      return (
        <Practice
          blocks={courseTracks.flatMap((track) =>
            courseBlocks(track).map(({ block, module, href }) => ({
              track,
              href,
              title: block.title,
              module: module.title,
            })),
          )}
        />
      );
    case "projects":
      return <Projects />;
    case "notes":
      return <Notes />;
    case "settings":
      return <Settings />;
    case "review":
      return <Review />;
    case "mentor":
      return <Mentor />;
    case "progress":
      return <Progress courseOverview={<CourseOverview />} />;
    case "search":
      return (
        <Search
          courseEntries={courseTracks.flatMap((track) =>
            courseBlocks(track).map(({ block, module, href }) => ({
              href,
              title: block.title,
              category: "Программа · " + courseNames[track],
              text: [
                module.title,
                block.example.language,
                /<style[\s>]|\.css\b/i.test(block.example.code) ? "CSS" : "",
                /<script[\s>]|\.js\b/i.test(block.example.code)
                  ? "JavaScript"
                  : "",
                block.goal,
                block.term,
                block.theory[0]?.slice(0, 600),
                block.practice.task.slice(0, 320),
              ].join(" "),
            })),
          )}
        />
      );
    default:
      notFound();
  }
}
