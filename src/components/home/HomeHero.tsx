"use client";

import { Component, type ReactNode, useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight } from "lucide-react";
import styles from "./HomeHero.module.css";

const LaptopScene = dynamic(() => import("./LaptopScene"), { ssr: false });

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function HomeHero() {
  const visual = useRef<HTMLDivElement>(null);
  const [capable, setCapable] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    const probe = requestAnimationFrame(() => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2");
      sync();
      setCapable(Boolean(context));
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    });
    query.addEventListener("change", sync);
    let intersects = true;
    const visibility = () => setVisible(intersects && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { intersects = entry.isIntersecting; visibility(); });
    if (visual.current) observer.observe(visual.current);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(probe);
      query.removeEventListener("change", sync);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  return (
    <section className={styles.hero} aria-labelledby="academy-hero-title">
      <div className={styles.content}>
        <p className={styles.eyebrow}>DEV ACADEMY · ТВОЯ СТУДИЯ РАЗРАБОТКИ</p>
        <h1 id="academy-hero-title">Научись создавать <span>настоящее.</span></h1>
        <p>Пиши код, проверяй идеи и собирай проекты. Три направления, одна инженерная студия.</p>
        <a className={styles.cta} href="#directions">Выбрать направление <ArrowUpRight aria-hidden="true" size={18} /></a>
      </div>
      <div ref={visual} className={styles.visual}>
        <div className={styles.window} aria-hidden="true" />
        <div className={styles.lamp} aria-hidden="true" />
        <div className={styles.desk} aria-hidden="true" />
        <div className={styles.fallback} data-ready={ready} aria-hidden="true"><div /><span /></div>
        <div className={styles.canvas} aria-hidden="true">
          {capable && <SceneBoundary><LaptopScene animate={visible && !paused && !reduced} onReady={() => setReady(true)} onLost={() => setReady(false)} /></SceneBoundary>}
        </div>
        <div className={styles.tags} aria-hidden="true"><span>C++</span><span>JS</span><span>CLI</span></div>
        {ready && !reduced && <button className={styles.pause} type="button" onClick={() => setPaused(!paused)}>{paused ? "Возобновить анимацию" : "Приостановить анимацию"}</button>}
      </div>
    </section>
  );
}
