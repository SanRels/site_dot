export type Files = Record<"index.html" | "style.css" | "script.js", string>;
export type Log = { type: "log" | "info" | "warn" | "error"; message: string };

export const starter: Files = {
  "index.html":
    '<main>\n  <h1>Моя первая страница</h1>\n  <button id="say">Показать сообщение</button>\n  <p id="result" aria-live="polite"></p>\n</main>',
  "style.css":
    "body { font: 1rem system-ui; color: #17213d; background: #e7eefb; }\nmain { max-width: 35rem; margin: 3rem auto; padding: 1rem; }\nbutton { padding: .7rem 1rem; cursor: pointer; }",
  "script.js":
    'document.querySelector("#say").addEventListener("click", () => {\n  document.querySelector("#result").textContent = "Обработчик сработал!";\n  console.info("Нажатие зарегистрировано");\n});',
};
const escapeEnd = (value: string, tag: string) =>
  value.replace(new RegExp("</" + tag, "gi"), "<\\/" + tag);
const literal = (value: string) =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

export function makePreview(
  files: Files,
  nonce: string,
  execute: boolean,
  measureGrid = false,
): string {
  // Parsing into a detached template never activates its resource elements.
  const template = document.createElement("template");
  template.innerHTML = files["index.html"];
  const inline: string[] = [];
  template.content
    .querySelectorAll(
      "script,frame,frameset,iframe,object,embed,base,link,meta,svg,math,noscript,template",
    )
    .forEach((el) => {
      if (
        el.tagName === "SCRIPT" &&
        !el.hasAttribute("src") &&
        (!el.hasAttribute("type") ||
          el.getAttribute("type") === "text/javascript")
      )
        inline.push(el.textContent ?? "");
      el.remove();
    });
  const untrustedAttrs =
    /^(?:on.*|href|src|srcset|imagesrcset|action|formaction|ping|poster|srcdoc|data|background|xlink:href|manifest|attributionsrc|target)$/i;
  template.content.querySelectorAll("*").forEach((el) => {
    for (const { name, value } of [...el.attributes]) {
      if (!untrustedAttrs.test(name)) continue;
      if (
        name === "src" &&
        /^(?:IMG|SOURCE)$/.test(el.tagName) &&
        /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(value)
      )
        continue;
      if (name === "href" && el.tagName === "A" && /^#[\w-]+$/.test(value))
        continue;
      el.removeAttribute(name);
    }
  });
  const code = [...inline, files["script.js"]].join("\n;\n");
  const js = execute
    ? `<script nonce="${nonce}">{const script=document.createElement("script"); script.nonce=document.currentScript.nonce; script.textContent=${literal(code)}; document.body.append(script); script.remove();}</script>`
    : "";
  // No unsafe-eval: only private nonced scripts can execute within the frame.
  const csp = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; child-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'`;
  const consoleBridge = `<script nonce="${nonce}">
  const send = (type,args) => {
    const message = args.map(x => { try { return typeof x === 'string' ? x : JSON.stringify(x); } catch { return '[значение недоступно]'; } }).join(' ').slice(0,512);
    parent.postMessage({channel:'academy-preview',type,message},'*');
  };
  for (const level of ['log','info','warn','error']) console[level] = (...a) => send(level,a);
  addEventListener('error', event => send('error',[event.message || 'Ошибка загрузки']));
  addEventListener('unhandledrejection', event => send('error',[String(event.reason)]));
  addEventListener('submit', event => event.preventDefault(), true);
  addEventListener('click', event => {
    const link = event.target?.closest?.('a');
    if(link && !(link.getAttribute('href')||'').startsWith('#')) event.preventDefault();
  }, true);
  </script>`;
  const probe =
    measureGrid && !execute
      ? `<script nonce="${nonce}">{
    const g=document.querySelector('.grid');
    const children=g ? Array.from(g.children).filter(el=>el.tagName==='ARTICLE') : [];
    const boxes=children.filter(el=>getComputedStyle(el).visibility==='visible').map(el=>el.getBoundingClientRect()).filter(box=>box.width>=20&&box.height>=16&&box.left>=0&&box.right<=innerWidth+1);
    parent.postMessage({token:'${nonce}',grid:!!g&&getComputedStyle(g).display==='grid',visible:boxes.length,rows:new Set(boxes.map(box=>Math.round(box.top))).size,width:innerWidth},'*');
  }</script>`
      : "";
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${escapeEnd(files["style.css"], "style")}</style>${consoleBridge}</head><body>${template.innerHTML}${js}${probe}</body></html>`;
}

export function readLog(input: unknown): Log | null {
  if (
    typeof input !== "object" ||
    !input ||
    !("channel" in input) ||
    input.channel !== "academy-preview" ||
    !("type" in input) ||
    !("message" in input)
  )
    return null;
  if (
    (input.type !== "log" &&
      input.type !== "info" &&
      input.type !== "warn" &&
      input.type !== "error") ||
    typeof input.message !== "string" ||
    input.message.length > 512
  )
    return null;
  return { type: input.type, message: input.message };
}

export function checkMarkup(html: string): string[] {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  const missing: string[] = [];
  if (!root.querySelector("main"))
    missing.push("Добавь элемент <main> для основного содержимого.");
  if (root.querySelectorAll("h1").length !== 1)
    missing.push("В этом упражнении нужен один заголовок <h1>.");
  if (
    [...root.querySelectorAll("button")].some(
      (b) =>
        !(
          b.textContent?.trim() ||
          b.getAttribute("aria-label")?.trim() ||
          b.querySelector('img[alt]:not([alt=""])')
        ),
    )
  )
    missing.push("У каждой кнопки должно быть доступное имя.");
  if (root.querySelector("img:not([alt])"))
    missing.push("Каждому изображению нужен атрибут alt.");
  return missing;
}

export function previewToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
