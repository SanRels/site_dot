"use client";
import { useEffect, useRef, useState } from "react";
import { useDraft } from "@/components/studio/Draft";

const sections = ["theory", "example", "checks", "practice", "next"] as const;
type Section = (typeof sections)[number] | "";
const valid = (value: unknown) =>
  typeof value === "string" &&
  (value === "" || sections.some((id) => id === value));

export function ReadingPosition({ id }: { id: string }) {
  const draft = useDraft<Section>("course.read." + id, "", valid);
  const [used, setUsed] = useState(false);
  const change = useRef(draft.change);
  useEffect(() => {
    change.current = draft.change;
  }, [draft.change]);
  useEffect(() => {
    if (!draft.ready) return;
    let active: Section = "";
    let timer: number | undefined;
    function observe() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        let near: Section = "";
        for (const target of sections) {
          const y = document
            .getElementById(target)
            ?.getBoundingClientRect().top;
          if (y !== undefined && y <= Math.min(360, window.innerHeight * 0.55))
            near = target;
        }
        if (near && near !== active) {
          active = near;
          change.current(near);
        }
      }, 320);
    }
    window.addEventListener("scroll", observe, { passive: true });
    return () => {
      window.removeEventListener("scroll", observe);
      window.clearTimeout(timer);
    };
  }, [draft.ready, id]);
  return !used && draft.ready && draft.value && draft.value !== "theory" ? (
    <a
      href={"#" + draft.value}
      className="textlink"
      onClick={() => setUsed(true)}
    >
      Вернуться к месту чтения
    </a>
  ) : null;
}
