"use client";
import { useEffect, useRef, useState } from "react";

type View<T> = {
  key: string;
  value: T;
  ready: boolean;
  status: string;
  error: string;
  conflict: boolean;
};
type Config<T> = {
  value: T;
  valid: (input: unknown) => boolean;
  legacy?: () => T | undefined;
};

const url = "/api/studio-state";
// One writer per key for the life of a mounted editor (including the final
// flush on navigation). SQLite revisions additionally guard across windows.
const active = new Map<string, Writer<unknown>>();
class Writer<T> {
  view: View<T>;
  observers = new Set<(value: View<T>) => void>();
  timer?: number;
  loading = false;
  posting = false;
  dirty = false;
  revision = 0;
  version = 0;

  constructor(
    readonly key: string,
    readonly config: Config<T>,
  ) {
    this.view = {
      key,
      value: config.value,
      ready: false,
      status: "Открываем черновик…",
      error: "",
      conflict: false,
    };
  }
  update(fields: Partial<View<T>>) {
    this.view = { ...this.view, ...fields };
    for (const observe of this.observers) observe(this.view);
  }
  release() {
    if (!this.observers.size && !this.dirty && !this.loading && !this.posting)
      active.delete(this.key);
  }
  async read() {
    const response = await fetch(url + "?key=" + encodeURIComponent(this.key), {
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error();
    const row = await response.json();
    if (
      row.key !== this.key ||
      !Number.isSafeInteger(row.revision) ||
      row.revision < 0 ||
      (row.revision === 0 ? row.value !== null : !this.config.valid(row.value))
    )
      throw Error();
    return row as { revision: number; value: T };
  }
  async load() {
    if (this.loading || this.posting) return;
    this.loading = true;
    this.update({ status: "Открываем черновик…", error: "" });
    try {
      const row = await this.read();
      this.revision = row.revision;
      this.dirty = false;
      let imported: T | undefined;
      if (row.revision === 0 && this.config.legacy) {
        try {
          const old = this.config.legacy();
          if (old !== undefined && this.config.valid(old)) imported = old;
        } catch {
          /* Empty or blocked browser storage is optional. */
        }
      }
      this.update({
        ready: true,
        conflict: false,
        value: row.revision ? row.value : this.config.value,
        status: row.revision ? "Сохранено в SQLite" : "Автосохранение включено",
      });
      if (imported !== undefined) this.change(imported, true);
    } catch {
      this.update({
        error: "Не удалось прочитать черновик. Данные в SQLite не изменены.",
        status: "",
      });
    } finally {
      this.loading = false;
      this.release();
    }
  }
  change(value: T, immediate = false) {
    if (!this.view.ready) return;
    this.dirty = true;
    this.version++;
    this.update({
      value,
      status: "Сохраняем…",
      error: this.view.conflict ? this.view.error : "",
    });
    if (this.view.conflict) return;
    if (immediate) void this.flush();
    else this.timer ??= window.setTimeout(this.flush, 200);
  }
  flush = async () => {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.dirty || this.posting || this.view.conflict) return;
    const { value } = this.view;
    if (!this.config.valid(value)) {
      this.update({
        error: "Проверь размер и формат черновика. Изменения не сохранены.",
        status: "",
      });
      return;
    }
    const version = this.version;
    this.posting = true;
    this.update({ status: "Сохраняем…", error: "" });
    let ok = false;
    try {
      const body = JSON.stringify({
        key: this.key,
        value,
        revision: this.revision,
      });
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: new Blob([body]).size < 60000,
        signal: AbortSignal.timeout(12000),
      });
      if (response.status === 409) {
        // A lost acknowledgement is not itself a conflict.
        const row = await this.read();
        if (JSON.stringify(row.value) !== JSON.stringify(value)) {
          this.update({
            conflict: true,
            error:
              "В другой вкладке есть другая версия. Скопируй свой текст перед загрузкой версии из SQLite.",
            status: "",
          });
          return;
        }
        this.revision = row.revision;
      } else {
        if (!response.ok) throw Error();
        const saved = await response.json();
        if (
          saved.key !== this.key ||
          !Number.isSafeInteger(saved.revision) ||
          saved.revision <= this.revision
        )
          throw Error();
        this.revision = saved.revision;
      }
      ok = true;
      if (this.version === version) {
        this.dirty = false;
        this.update({ status: "Сохранено в SQLite", error: "" });
      }
    } catch {
      this.update({
        error:
          "Изменения не сохранены. Проверь локальный сервер и повтори сохранение.",
        status: "",
      });
    } finally {
      this.posting = false;
      if (ok && this.dirty) void this.flush();
      this.release();
    }
  };
}

export function useDraft<T>(
  key: string,
  initial: T,
  valid: (input: unknown) => boolean,
  legacy?: () => T | undefined,
) {
  const config = useRef<Config<T>>({ value: initial, valid, legacy });
  const handle = useRef<Writer<T> | null>(null);
  const [snapshot, setSnapshot] = useState<View<T> | null>(null);
  useEffect(() => {
    config.current = { value: initial, valid, legacy };
  }, [initial, valid, legacy]);
  useEffect(() => {
    const writer =
      (active.get(key) as Writer<T> | undefined) ??
      new Writer<T>(key, config.current);
    active.set(key, writer as Writer<unknown>);
    handle.current = writer;
    writer.observers.add(setSnapshot);
    if (!writer.view.ready) void writer.load();
    else
      queueMicrotask(() => {
        if (writer.observers.has(setSnapshot)) setSnapshot(writer.view);
      });
    function hide() {
      if (document.visibilityState === "hidden") void writer.flush();
    }
    function warn(e: BeforeUnloadEvent) {
      if (writer.dirty) {
        void writer.flush();
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("pagehide", writer.flush);
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hide);
    return () => {
      writer.observers.delete(setSnapshot);
      window.removeEventListener("pagehide", writer.flush);
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hide);
      void writer.flush();
      writer.release();
    };
  }, [key]);
  const view = snapshot?.key === key ? snapshot : null;
  return {
    value: view ? view.value : initial,
    ready: !!view?.ready,
    status: view?.status ?? "Открываем черновик…",
    error: view?.error ?? "",
    conflict: !!view?.conflict,
    change(next: T | ((previous: T) => T), immediate = false) {
      const writer = handle.current;
      if (writer?.key !== key) return;
      writer.change(
        typeof next === "function"
          ? (next as (previous: T) => T)(writer.view.value)
          : next,
        immediate,
      );
    },
    retry() {
      const writer = handle.current;
      if (!writer) return;
      if (!writer.view.ready) void writer.load();
      else if (!writer.view.conflict) void writer.flush();
      else if (
        confirm(
          "Загрузить сохранённую версию и отменить свои несохранённые изменения?",
        )
      )
        void writer.load();
    },
  };
}
type SaveState = {
  status: string;
  error: string;
  conflict: boolean;
  retry: () => void;
};
export function SaveStatus({ drafts }: { drafts: SaveState[] }) {
  const failure = drafts.find((d) => d.error);
  const status =
    drafts.find((d) => d.status === "Сохраняем…") ??
    drafts.find((d) => d.status === "Открываем черновик…") ??
    drafts.find((d) => d.status === "Сохранено в SQLite") ??
    drafts[0];
  return failure ? (
    <div className="error" role="alert">
      {failure.error}{" "}
      <button type="button" className="btn" onClick={failure.retry}>
        {failure.conflict ? "Загрузить версию из SQLite" : "Повторить"}
      </button>
    </div>
  ) : (
    <small aria-live="polite">{status.status}</small>
  );
}
