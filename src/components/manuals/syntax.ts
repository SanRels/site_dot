export type Fragment = {
  kind: "text" | "code" | "block";
  value: string;
  language?: string;
};

// Ordered, bounded expressions for the teaching vocabulary, not a Markdown
// parser. Surrounding words (including Cyrillic) are never split into tokens.
const known = [
  // Короткое выражение или группа операторов C++ из вопроса. Включаем
  // разделители и пробелы в один фрагмент, но не соседний русский текст.
  // Длина ограничена, переносы строк и разметку разбираем отдельно.
  /(?:const )?(?:int|unsigned|char|double|float|bool|auto|void|std::string)[*&]{0,2} [A-Za-z_][\w \t,:;.=+*/%&|!{}()[\]<>?-]{0,140};/,
  /(?:std::(?:cout|cin|cerr)|for|if|return) [\w \t,:.=+*/%&|!{}()[\]<>?-]{1,120};/,
  /(?:[&*])?[A-Za-z_]\w{0,31} (?:==|!=|<=|>=|=|<|>) (?:[&*])?[A-Za-z_0-9]\w{0,31}(?: (?:&&|\|\|) [A-Za-z_]\w{0,31} (?:==|!=|<=|>=|<|>) -?\d{1,12})?;?/,
  /(?:\+\+|--)[A-Za-z_]\w{0,31};?/,
  /<\/?[A-Za-z][\w-]*(?:\s+[^<>\n]{1,140})?\/?>/,
  /(?:id|name|for|href|src|type|class|lang|action|alt)=(?:"[^"\n]{0,100}"|'[^'\n]{0,100}')/,
  /(?:\.\.\/|[A-Za-z0-9_-]+\/){0,5}[\w-]+\.(?:html?|css|scss|js|cpp|hpp|md|jpg|png|svg|txt|yaml|yml|sh|h)/i,
  /(?:git (?:add|commit|log|status|branch|diff|revert|push|pull|clone|switch|init)|docker (?:compose|build|run)|kubectl (?:get|apply|describe|rollout)|kind load docker-image)(?: (?:[-\w./]+|"[^"\n]{1,90}")){0,4}/,
  /(?:const )?(?:int|char|double|void|bool|Entry|std::(?:string|ostream|vector<\w+>))(?:[*&]{1,3})?(?: (?:const )?[a-zA-Z]\w*)?/,
  /(?:[a-zA-Z]\w*(?:::|\.)){0,3}[a-zA-Z]\w*\([^()\n]{0,64}\);?/,
  /operator<<|out << a << b|(?:new|delete)\[\]|delete [pq]|nullptr|firstDebt|main|public|private|override|virtual|return|false|true|class|struct|size_t/,
  /\{[0-9, ]{2,32}\}|[a-zA-Z]\w*\[[a-zA-Z0-9]+\]|[pq] != nullptr|q = p \+ 1|a \+ 3|c = b|\(\*p\)\+\+|\*p\+\+|[&*][a-zA-Z]\w*|\+\+p|=>/,
  /@media \((?:min-|max-)?width: \d+px\)|(?:min-width|max-width|line-height|margin-top|letter-spacing|border-radius|object-fit|padding|box-sizing|text-align|height|width|margin|outline|transform|display|color|border|gap): ?(?:[-\w.%#]+(?:\([-0-9a-z%]+\))?)(?:;)?/,
  /article(?: >|,)? p|:focus-visible|:hover|[.#](?:note|ticket|title|list|lead|notice|card|grid|active)(?:__\w+)?/,
  /(?:flex-wrap|flex-grow|align-items|align-self|justify-content|box-sizing|border-box|content-box|padding|margin|display|border|gap|grid-template-columns|textContent|innerHTML|addEventListener|querySelector|classList|localStorage|data-theme|viewBox|placeholder|href|lang|src|alt|submit|click|html|body|section|article|head|title|label|button|input|img|nav|span|link|li|ul|ol|h[1-6]|script|style|const|let|async|await|Promise)/,
  /\$[1*#]|"\$1"|127\.0\.0\.1(?::\d+(?::\d+)?)?|kube-scheduler|Dockerfile|readiness|chmod|pwd|ls|mkdir|uniq -c|grep/,
];
const tokens = new RegExp(
  String.raw`(?<![\p{L}\d_])(?:` +
    known.map((r) => r.source).join("|") +
    String.raw`)(?![\p{L}\d_])`,
  "gu",
);
const markup = /`{3}([\w+#.-]*)\r?\n[\s\S]*?`{3}|`[^`\n]+`/g;

function plain(text: string, parts: Fragment[]) {
  let pos = 0;
  for (const match of text.matchAll(tokens)) {
    if (match.index > pos)
      parts.push({ kind: "text", value: text.slice(pos, match.index) });
    parts.push({ kind: "code", value: match[0] });
    pos = match.index + match[0].length;
  }
  if (pos < text.length) parts.push({ kind: "text", value: text.slice(pos) });
}

export function syntaxParts(text: string): Fragment[] {
  const parts: Fragment[] = [];
  let pos = 0;
  for (const match of text.matchAll(markup)) {
    plain(text.slice(pos, match.index), parts);
    const block = match[1] !== undefined;
    parts.push({
      kind: block ? "block" : "code",
      value: match[0],
      language: match[1],
    });
    pos = match.index + match[0].length;
  }
  plain(text.slice(pos), parts);
  return parts;
}
