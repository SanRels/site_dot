import { syntaxParts } from "./syntax";
import css from "./notation.module.css";

const names: Record<string, string> = {
  cpp: "C++",
  html: "HTML",
  scss: "SCSS",
  css: "CSS",
  js: "JavaScript",
  javascript: "JavaScript",
  bash: "Bash",
  sh: "Shell",
  yaml: "YAML",
  dockerfile: "Dockerfile",
  text: "Текст",
};
export function languageName(language: string) {
  return Object.hasOwn(names, language.toLowerCase())
    ? names[language.toLowerCase()]
    : language;
}

// React escapes every value. No HTML parser, Markdown interpretation, worker,
// evaluation or network requests. Plain text keeps all operators verbatim.
export function Inline({ text }: { text: string }) {
  return (
    <span className={css.inline}>
      {syntaxParts(text).map(({ kind, value }, i) =>
        kind === "text" ? value : <code key={i}>{value}</code>,
      )}
    </span>
  );
}
export function Explanation({
  text,
  language,
}: {
  text: string;
  language: string;
}) {
  return (
    <div className={"preserve " + css.copy}>
      {syntaxParts(text).map(({ kind, value, language: hint }, i) => {
        if (kind === "text") return value;
        if (kind === "code") return <code key={i}>{value}</code>;
        const label = languageName(hint || language);
        return (
          <pre key={i} tabIndex={0} aria-label={label} data-language={label}>
            <code>{value}</code>
          </pre>
        );
      })}
    </div>
  );
}
