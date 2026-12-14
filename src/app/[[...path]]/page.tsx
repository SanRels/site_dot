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
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const [route, trackId, lessonId] = path;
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
      <Manuals track={track.id} subject={subject} work={work} key={work.id} />
    );
  }
  if (route === "learn" && trackId && path.length <= 3) {
    const track = tracks.find((t) => t.id === trackId);
    if (!track) notFound();
    if (!lessonId) return <Roadmap track={track} />;
    const lesson = track.lessons.find((l) => l.id === lessonId);
    if (!lesson) notFound();
    return <LessonView track={track} lesson={lesson} key={lesson.id} />;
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
      return <Practice />;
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
      return <Progress />;
    case "search":
      return <Search />;
    default:
      notFound();
  }
}
