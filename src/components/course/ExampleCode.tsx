"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { languageName } from "@/components/manuals/Notation";
import css from "./course.module.css";

const tokens =
  /\/\/[^\n]*|<!--[^\n]*?-->|#(?:include|pragma|define)\b|(?:^|\n)#[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|<\/?[A-Za-z][\w-]*(?=[\s>])|\b(?:if|elif|then|fi|else|let|const|for|while|return|class|function|echo|int|void|auto|include|bool|nullptr|true|false|kubectl|docker|git|FROM|RUN|COPY|CMD)\b|\b\d+(?:\.\d+)?\b/g;

export function ExampleCode({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [notice, set] = useState("");
  const parts: { value: string; tone?: string }[] = [];
  let at = 0;
  if (language !== "text" && code.length < 16000) {
    for (const match of code.matchAll(tokens)) {
      if (match.index > at) parts.push({ value: code.slice(at, match.index) });
      const value = match[0];
      const tone =
        value.startsWith("//") ||
        value.startsWith("<!--") ||
        value.startsWith("\n#")
          ? "comment"
          : /^[\x22\x27]/.test(value)
            ? "quote"
            : /^\d/.test(value)
              ? "number"
              : "keyword";
      parts.push({ value, tone });
      at = match.index + value.length;
    }
  }
  if (at < code.length) parts.push({ value: code.slice(at) });
  return (
    <div className={"codebox " + css.codeExample}>
      <div className={css.codeHead}>
        <span className="kicker">{languageName(language)}</span>
        <button
          type="button"
          className="textlink"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              set("Скопировано");
            } catch {
              set("Выдели код для копирования");
            }
          }}
        >
          {notice === "Скопировано" ? (
            <Check size={16} aria-hidden />
          ) : (
            <Copy size={16} aria-hidden />
          )}{" "}
          Скопировать пример
        </button>
      </div>
      <pre tabIndex={0}>
        <code data-mentor-code="true">
          {parts.map(({ value, tone }, i) =>
            tone ? (
              <span key={i} data-token={tone}>
                {value}
              </span>
            ) : (
              value
            ),
          )}
        </code>
      </pre>
      {notice && (
        <p role="status" className={css.note}>
          {notice}
        </p>
      )}
    </div>
  );
}
