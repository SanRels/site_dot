"use client";

import { Component, type ReactNode, useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Map,
  Pause,
  Play,
  Cpu,
  CodeXml,
  Terminal,
  Repeat2,
  CheckCircle2,
} from "lucide-react";
import { findWork, workHref } from "@/content/manuals";
import { tracks } from "@/content/catalog";
import { useAcademy } from "@/components/studio/Studio";
import type { SceneQuality } from "./scene-quality";
import styles from "./HomeHero.module.css";

const LaptopScene = dynamic(() => import("./LaptopScene"), { ssr: false });

class SceneBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const index = tracks.flatMap((track) =>
  track.lessons.map((lesson, position) => ({
    track,
    lesson,
    position: position + 1,
    href: "/learn/" + track.id + "/" + lesson.id,
  })),
);
const icons = { cpp: Cpu, frontend: CodeXml, devops: Terminal };
const names = { cpp: "C++", frontend: "Фронтенд", devops: "DevOps" };

function SceneViewport({
  active,
  animate,
  quality,
  motion,
  paused,
  togglePause,
}: {
  active: boolean;
  animate: boolean;
  quality: SceneQuality;
  motion: boolean;
  paused: boolean;
  togglePause: () => void;
}) {
  const [ready, setReady] = useState(false);
  const pauseLabel = paused ? "Возобновить анимацию" : "Приостановить анимацию";
  return (
    <>
      <div
        className={styles.fallback}
        data-hero-scene="poster"
        data-ready={ready && active}
        aria-hidden="true"
      />
      <div
        className={styles.canvas}
        data-hero-scene="canvas"
        data-ready={ready && active}
        aria-hidden="true"
      >
        {active && (
          <SceneBoundary onError={() => setReady(false)}>
            <LaptopScene
              quality={quality}
              animate={animate}
              onReady={() => setReady(true)}
              onLost={() => setReady(false)}
            />
          </SceneBoundary>
        )}
      </div>
      {ready && active && motion && (
        <button
          className={styles.pause}
          type="button"
          onClick={togglePause}
          aria-label={pauseLabel}
          title={pauseLabel}
        >
          {paused ? (
            <Play aria-hidden size={16} />
          ) : (
            <Pause aria-hidden size={16} />
          )}
        </button>
      )}
    </>
  );
}

export default function HomeHero() {
  const {
    completed,
    attempts,
    settings,
    setPrefs,
    ready: loaded,
  } = useAcademy();
  // Only count published lessons. Neither opening a lesson nor clicking the
  // primary button creates a completion or an attempt.
  const passed = new Set(completed);
  const recent = new Set(attempts.map((a) => a.lessonId));
  const finished = index.filter(({ lesson }) => passed.has(lesson.id)).length;
  const unfinished = index.filter(({ lesson }) => !passed.has(lesson.id));
  const retry = unfinished.filter(({ lesson }) => recent.has(lesson.id)).length;
  const previous = index.find(({ href }) => href === settings.lastLesson);
  const newPath =
    typeof settings.lastLesson === "string" &&
    /^\/course\/(?:cpp|frontend|devops)\/[a-z0-9-]+\/[a-z0-9-]+$/.test(
      settings.lastLesson,
    )
      ? settings.lastLesson
      : null;
  const currentTrack = previous?.track.id ?? attempts[0]?.trackId;
  const next =
    unfinished.find(({ href }) => href === previous?.href) ??
    unfinished.find(({ track }) => track.id === currentTrack) ??
    unfinished[0];
  const manual = findWork(settings.lastLesson);
  const returning = Boolean(
    newPath || manual || previous || attempts.length || finished,
  );
  const nextHref =
    newPath ??
    (manual
      ? workHref(manual)
      : loaded && returning
        ? (next?.href ?? "/review")
        : "/course");
  const progress = index.length
    ? Math.min(
        unfinished.length ? 99 : 100,
        Math.round((finished / index.length) * 100),
      )
    : 0;
  const trackDone =
    next?.track.lessons.filter((l) => passed.has(l.id)).length ?? 0;
  const Icon = manual
    ? icons[manual.track]
    : next
      ? icons[next.track.id]
      : Repeat2;
  const [capable, setCapable] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const visual = useRef<HTMLDivElement>(null);
  const quality =
    settings.graphics === "high" || settings.graphics === "low"
      ? settings.graphics
      : "auto";
  const staticScene = settings.graphics === "static";
  const paused = settings.scenePaused === true;
  const motion = !reduced && !settings.still;
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    const probe = requestAnimationFrame(() => {
      sync();
      if (!loaded || staticScene) return;
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", {
        powerPreference: "low-power",
      });
      setCapable(Boolean(context));
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    });
    query.addEventListener("change", sync);
    let intersects = true;
    const visibility = () => setVisible(intersects && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry.isIntersecting;
      visibility();
    });
    if (visual.current) observer.observe(visual.current);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(probe);
      query.removeEventListener("change", sync);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [staticScene, loaded]);
  return (
    <section className={styles.hero} aria-labelledby="academy-hero-title">
      <div className={styles.content}>
        <p className={styles.eyebrow}>Твоя персональная академия разработки</p>
        <h1 id="academy-hero-title">
          Изучи <span>разработку</span>
          <br /> с нуля до <span>профи</span>
        </h1>
        <p className={styles.intro}>
          Пиши код с первого урока. Собирай проекты и разбирай ошибки
          с&nbsp;ИИ-наставником.
        </p>
        <div className={styles.actions}>
          <Link className={styles.cta} href={nextHref}>
            {next || manual ? (
              <Play aria-hidden size={15} fill="currentColor" />
            ) : (
              <Repeat2 aria-hidden size={17} />
            )}
            {!next && !manual && !newPath
              ? "Повторить материал"
              : returning
                ? "Продолжить обучение"
                : "Начать обучение"}
            <ArrowRight aria-hidden size={17} />
          </Link>
          <Link className={styles.secondary} href="/course">
            <Map aria-hidden size={18} />
            Карта обучения
          </Link>
        </div>
      </div>
      <div ref={visual} className={styles.visual}>
        <SceneViewport
          key={staticScene ? "static" : "live"}
          active={loaded && capable && !staticScene}
          animate={visible && !paused && motion}
          quality={quality}
          motion={motion}
          paused={paused}
          togglePause={() => void setPrefs({ scenePaused: !paused })}
        />
      </div>
      <div className={styles.widgets} aria-busy={!loaded}>
        <Link className={styles.widget} href={nextHref}>
          <h2>
            {loaded
              ? !next && !manual && !newPath
                ? "Повторение"
                : returning
                  ? "Продолжить обучение"
                  : "Программа обучения"
              : "Уроки"}
            <ArrowRight aria-hidden size={19} />
          </h2>
          {loaded ? (
            <div className={styles.lesson}>
              <span
                className={styles.tile}
                data-track={manual?.track ?? next?.track.id}
              >
                <Icon aria-hidden />
              </span>
              {manual ? (
                <div>
                  <strong>{manual.title}</strong>
                  <p>
                    {manual.independent
                      ? "Самостоятельный DevOps"
                      : "Работа по методичке"}
                  </p>
                </div>
              ) : !returning ? (
                <div>
                  <strong>Выбери дисциплину</strong>
                  <p>Теория, пример и практика</p>
                </div>
              ) : next ? (
                <div>
                  <strong>{next.track.title}</strong>
                  <p>
                    Урок {next.position} из {next.track.lessons.length} ·{" "}
                    {next.lesson.title}
                  </p>
                  <progress
                    value={trackDone}
                    max={next.track.lessons.length}
                    aria-label={"Пройдено: " + next.track.title}
                  />
                </div>
              ) : (
                <div>
                  <strong>Все уроки пройдены</strong>
                  <p>Закрепи знания с помощью карточек.</p>
                </div>
              )}
            </div>
          ) : (
            <span>Загружаем данные…</span>
          )}
        </Link>
        <Link className={styles.widget} href="/progress">
          <h2>
            Мой прогресс · справочник
            <ArrowUpRight aria-hidden size={18} />
          </h2>
          <div className={styles.summary}>
            <div className={styles.ring}>
              <svg viewBox="0 0 42 42" aria-hidden>
                <circle cx="21" cy="21" r="18" />
                <circle
                  cx="21"
                  cy="21"
                  r="18"
                  pathLength="100"
                  strokeDasharray={String(loaded ? progress : 0) + " 100"}
                />
              </svg>
              <strong>{loaded ? progress + "%" : "…"}</strong>
            </div>
            <div className={styles.counts}>
              <p>
                <CheckCircle2 size={15} aria-hidden />
                Завершено <b>{loaded ? finished : "…"}</b>
              </p>
              <p>
                <Repeat2 size={15} aria-hidden />
                Повторить <b>{loaded ? retry : "…"}</b>
              </p>
              <p>
                <span aria-hidden />
                Всего уроков <b>{index.length}</b>
              </p>
            </div>
          </div>
        </Link>
        <div className={styles.widget} id="directions">
          <h2>
            <Link href="/course">
              Направления обучения
              <ArrowUpRight aria-hidden size={18} />
            </Link>
          </h2>
          <div className={styles.tracks}>
            {tracks.map(({ id, title }) => {
              const Symbol = icons[id];
              return (
                <Link
                  key={id}
                  href={"/course/" + id}
                  data-track={id}
                  aria-label={title}
                >
                  <span className={styles.tile}>
                    <Symbol aria-hidden />
                  </span>
                  {names[id]}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
