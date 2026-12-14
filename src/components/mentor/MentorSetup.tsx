"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  CheckCircle2,
  ChevronDown,
  HardDrive,
  Server,
} from "lucide-react";
import { reason } from "../studio/Studio";
import {
  layerFraction,
  oldOllama,
  readLayers,
  type Layer,
  type SetupState,
} from "./setup-protocol";
import css from "./setup.module.css";

const choices = [
  {
    tag: "qwen3.5:9b",
    label: "Qwen3.5 9B",
    size: "6,6 ГБ",
    note: "Основная · сложный разбор",
  },
  {
    tag: "qwen3.5:4b",
    label: "Qwen3.5 4B",
    size: "3,3 ГБ",
    note: "Облегчённая · меньше памяти",
  },
  {
    tag: "gemma3:4b",
    label: "Gemma 3 4B",
    size: "3,4 ГБ",
    note: "Альтернатива · другое семейство",
  },
] as const;
type Props = {
  setup: SetupState | null;
  models: string[];
  model: string;
  locked: boolean;
  running: boolean;
  setRunning: (state: boolean) => void;
  probe: (check?: boolean) => Promise<string[]>;
  enable: (value: boolean) => Promise<void>;
  choose: (value: string) => Promise<boolean>;
};
export default function MentorSetup({
  setup,
  models,
  model,
  locked,
  running,
  setRunning,
  probe,
  enable,
  choose,
}: Props) {
  const [index, pick] = useState(0);
  const [approved, allow] = useState(false);
  const [event, setEvent] = useState<Layer | null>(null);
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const [sample, show] = useState("");
  const [testing, test] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const choice = choices[index];
  const known = models.includes(choice.tag);
  const enabled = setup?.enabled;
  const active = !!(enabled && setup?.reachable);
  const canInstall =
    active && setup?.compatible === true && !oldOllama(setup.version);
  const ready = !!model && active;
  const block = locked || running;
  const fraction = event ? layerFraction(event) : undefined;
  function reset() {
    allow(false);
    setNote("");
    setEvent(null);
    show("");
    setFailed(false);
  }
  async function run(kind: "pull" | "sample") {
    if (controller.current || block || !active) return;
    if (kind === "pull" && (!canInstall || !approved || known)) return;
    if (kind === "sample" && !ready) return;
    const abort = new AbortController();
    controller.current = abort;
    reset();
    test(kind === "sample");
    setRunning(true);
    try {
      const response = await fetch(
        kind === "pull" ? "/api/mentor/setup" : "/api/mentor",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            kind === "pull"
              ? { model: choice.tag, confirm: true }
              : {
                  model,
                  message:
                    "Объясни по-русски одним коротким предложением, зачем нужна переменная.",
                  remember: false,
                  mode: "quick",
                  level: "beginner",
                },
          ),
          signal: abort.signal,
          cache: "no-store",
        },
      );
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        throw Error(
          typeof data?.error === "string"
            ? data.error.slice(0, 350)
            : "Операция недоступна. Проверь локальную службу.",
        );
      }
      if (kind === "pull") {
        await readLayers(response.body, setEvent);
        abort.signal.throwIfAborted();
        const refreshed = await probe();
        abort.signal.throwIfAborted();
        if (!refreshed.includes(choice.tag))
          throw Error(
            "Загрузка закончилась, но модель не появилась в локальном списке. Повтори проверку подключения.",
          );
        if (!(await choose(choice.tag)))
          throw Error(
            "Модель установлена, но выбор не сохранился. Проверь хранилище и выбери модель ещё раз.",
          );
        setNote("Модель найдена в Ollama и выбрана. Проверь первый ответ.");
      } else {
        const reader = response.body
          .pipeThrough(new TextDecoderStream())
          .getReader();
        let result = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          result += value;
          if (result.length > 16000) {
            await reader.cancel();
            throw Error("Превышен размер первого ответа.");
          }
          show(result);
        }
        abort.signal.throwIfAborted();
        if (!result.trim())
          throw Error(
            "Модель вернула пустой ответ. Проверь память и версию Ollama.",
          );
        setNote(
          "Первый ответ получен. Этот пробный диалог не записан в историю.",
        );
      }
    } catch (e) {
      setFailed(true);
      setNote(
        abort.signal.aborted
          ? kind === "pull"
            ? "Запрос остановлен. У Ollama могут остаться загруженные части файла."
            : "Проверка остановлена. Показана только полученная часть."
          : reason(e),
      );
    } finally {
      controller.current = null;
      setRunning(false);
      setEvent(null);
    }
  }
  return (
    <>
      <details className={css.wizard}>
        <summary>
          <Server aria-hidden size={19} />
          Настроить Ollama
          <ChevronDown className={css.down} aria-hidden size={17} />
        </summary>
        <div className={css.steps}>
          <section>
            <h3>
              <span>1</span>Локальная служба
            </h3>
            <p>
              {setup
                ? setup.installed
                  ? "Команда Ollama найдена."
                  : "В стандартном окружении команда Ollama не найдена. Служба может быть установлена отдельно."
                : "Не удалось проверить окружение."}{" "}
              {setup?.reachable === true
                ? "Служба отвечает на 127.0.0.1:11434."
                : setup?.reachable === false
                  ? "Служба не отвечает на 127.0.0.1:11434."
                  : "Служба ещё не проверена."}
              {setup?.version ? " Версия: " + setup.version + "." : ""}
            </p>
            {oldOllama(setup?.version ?? null) && (
              <p role="alert">
                Для Qwen3.5 4B и 9B обнови Ollama: эти модели добавлены в версии
                0.17.5.
              </p>
            )}
            <div className={css.actions}>
              {!setup?.pinnedOff && (
                <button
                  type="button"
                  className="btn primary"
                  disabled={!setup || block}
                  onClick={() => {
                    reset();
                    void enable(!enabled);
                  }}
                >
                  {enabled ? "Выключить наставника" : "Включить наставника"}
                </button>
              )}
              {!setup?.pinnedOff && (
                <button
                  type="button"
                  className="btn"
                  disabled={block}
                  onClick={() => {
                    reset();
                    void probe(true);
                  }}
                >
                  Проверить службу
                </button>
              )}
            </div>
            {setup?.pinnedOff ? (
              <p>
                Наставник отключён при запуске. Чтобы разрешить подключение,
                перезапусти академию без ACADEMY_OLLAMA=0.
              </p>
            ) : (
              <p>
                Проверка службы обращается только к этому компьютеру. Выбор
                сохраняется в академии. После включения при обычном запуске она
                проверяет локальную Ollama, но не запускает службу сама.
              </p>
            )}
            {!setup?.reachable && (
              <details>
                <summary>Как запустить службу на Linux</summary>
                <p>
                  Если программы нет, смотри{" "}
                  <a
                    href="https://ollama.com/download/linux"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    официальную установку Ollama
                  </a>
                  . Если она установлена, но служба не работает, выполни в
                  отдельном терминале:
                </p>
                <code>
                  OLLAMA_NO_CLOUD=1 OLLAMA_HOST=127.0.0.1:11434
                  OLLAMA_MAX_LOADED_MODELS=1 OLLAMA_NUM_PARALLEL=1 ollama serve
                </code>
                <p>
                  Эта команда разрешает одну модель и один запрос за раз для
                  экономии памяти. Не запускай второй экземпляр работающей
                  службы. Проверь действующие параметры, затем нажми «Проверить
                  службу».
                </p>
              </details>
            )}
          </section>
          <section>
            <h3>
              <span>2</span>Выбор модели
            </h3>
            <div
              className={css.options}
              role="group"
              aria-label="Рекомендуемые модели"
            >
              {choices.map((item, i) => (
                <button
                  type="button"
                  key={item.tag}
                  disabled={block}
                  aria-pressed={i === index}
                  onClick={() => {
                    reset();
                    pick(i);
                  }}
                >
                  <span>{item.note}</span>
                  <strong>{item.label}</strong>
                  <span>{item.tag}</span>
                  <span className={css.capacity}>
                    {models.includes(item.tag) ? (
                      <CheckCircle2 aria-hidden size={16} />
                    ) : (
                      <HardDrive aria-hidden size={16} />
                    )}
                    {models.includes(item.tag)
                      ? "Уже на устройстве"
                      : "около " + item.size}
                  </span>
                </button>
              ))}
            </div>
            <p>
              Размеры относятся к весам Q4_K_M и могут измениться. Контекст и
              служба требуют дополнительной памяти. На RTX 4060 Laptop с 8 ГБ
              видеопамяти полное размещение 9B на видеокарте не гарантировано.
              При нехватке памяти начни с 4B. Другие совместимые модели доступны
              в списке диалога.
            </p>
            {known ? (
              <button
                type="button"
                className="btn"
                disabled={block || model === choice.tag}
                onClick={() => {
                  reset();
                  void choose(choice.tag);
                }}
              >
                {model === choice.tag
                  ? "Выбрана для диалога"
                  : "Выбрать для диалога"}
              </button>
            ) : !active ? (
              <p>Для загрузки включи наставника и проверь локальную службу.</p>
            ) : !canInstall ? (
              <p>
                Совместимость с мастером не подтверждена. Проверь версию службы
                перед загрузкой.
              </p>
            ) : (
              <>
                <label className={css.agree}>
                  <input
                    type="checkbox"
                    checked={approved}
                    disabled={block}
                    onChange={(e) => allow(e.target.checked)}
                  />
                  Подтверждаю загрузку {choice.tag} через интернет, около{" "}
                  {choice.size}. Понадобится свободное место на диске.
                </label>
                <button
                  className="btn primary"
                  type="button"
                  disabled={!approved || block}
                  onClick={() => void run("pull")}
                >
                  <ArrowDownToLine size={17} aria-hidden />
                  Скачать модель
                </button>
              </>
            )}
            {running && !testing && (
              <div role="status">
                <p>
                  {event?.status === "verifying"
                    ? "Проверяем файлы…"
                    : event?.status === "success"
                      ? "Сверяем список моделей…"
                      : fraction === undefined
                        ? "Ждём сведения о загрузке…"
                        : "Текущий слой: " +
                          fraction +
                          " %. Это не общий процент загрузки."}
                </p>
                <progress
                  max={100}
                  value={fraction}
                  aria-label="Загрузка текущего слоя"
                />
              </div>
            )}
          </section>
          <section>
            <h3>
              <span>3</span>Проверка ответа
            </h3>
            <p>
              {ready
                ? "Выбрана " +
                  model +
                  ". Будет задан короткий вопрос о переменной, без кода, урока и личной истории."
                : "После установки выбери локальную модель и проверь её отдельным коротким вопросом."}
            </p>
            <button
              type="button"
              className="btn"
              disabled={block || !ready}
              onClick={() => void run("sample")}
            >
              Проверить первый ответ
            </button>
            {sample && <p className={css.sample}>{sample}</p>}
          </section>
          {note && <p role={failed ? "alert" : "status"}>{note}</p>}
          <details>
            <summary>Сеть, память и ошибки подключения</summary>
            <p>
              Нет связи со службой? Проверь, запущена ли она на 127.0.0.1:11434.
              Проверь, что VPN или прокси не перенаправляют обращения к
              локальному адресу.
            </p>
            <p>
              Если загрузка сообщает об ошибке DNS, проверь интернет и
              разрешение имени реестра моделей в своей сети. Для обычных
              локальных ответов интернет не нужен. Сравни объём свободного места
              с размером выбранной модели.
            </p>
            <p>
              Если не хватает памяти, закрой лишние приложения, попробуй 4B и
              быстрый режим. Команда <code>ollama ps</code> покажет
              распределение загрузки между процессором и видеокартой у активной
              модели.
            </p>
          </details>
        </div>
      </details>
      {running && (
        <div className={css.cancel}>
          <span role="status">
            {testing
              ? "Ожидаем первый ответ…"
              : fraction === undefined
                ? "Запрос на установку выполняется…"
                : "Текущий слой: " + fraction + " %"}
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => controller.current?.abort()}
          >
            {testing ? "Остановить проверку" : "Остановить загрузку"}
          </button>
        </div>
      )}
    </>
  );
}
