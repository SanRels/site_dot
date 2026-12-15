import { layoutProbe } from "./layout-probe";
export type Files = Record<"index.html" | "style.css" | "script.js", string>;
export type Log = { type: "log" | "info" | "warn" | "error"; message: string };

export const starter: Files = {
  "index.html": `<header>
  <strong>&lt;/&gt; Dev Academy</strong>
  <span>Мой сайт</span>
</header>

<main>
  <h1>Привет, Dev Academy!</h1>
  <p>Создаём сайты своими руками</p>
  <button id="say">Показать сообщение</button>
  <p id="result" aria-live="polite"></p>
</main>`,
  "style.css": `body {
  margin: 0;
  color: #fff;
  background: #10152d;
  font: 16px system-ui, sans-serif;
}
header {
  display: flex;
  justify-content: space-between;
  padding: 18px 5%;
  font-size: 14px;
}
main {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  text-align: center;
  padding: 10vh 12px;
  min-height: calc(100vh - 60px);
  box-sizing: border-box;
  background:
    radial-gradient(ellipse at 46% 91%, #ed8bbb, transparent 53%),
    linear-gradient(#10152d, #473990 53%, #9673ea);
}
/* Два горных хребта, нарисованных на CSS */
main::before, main::after {
  content: "";
  position: absolute;
  inset: auto 0 0;
  height: 57%;
  z-index: -1;
  background: linear-gradient(#4e438d, #1a1c50);
  clip-path: polygon(0 13%,12% 41%,25% 35%,37% 55%,
    60% 75%,76% 45%,92% 12%,100% 34%,100% 100%,0 100%);
}
main::after {
  height: 40%;
  background: #141735;
  transform: scaleX(-1);
}
h1 { font-size: clamp(24px, 6vw, 56px); }
button {
  background: #5732b6;
  color: #fff;
  padding: 12px 24px;
  border: 1px solid #b1a2fc;
  border-radius: 32px;
  cursor: pointer;
}
button:hover { background: #44269d; }
#result { text-shadow: 0 1px 5px #10152d; }`,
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
  measureGrid: boolean | "layout" = false,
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
  const scriptPolicy = execute || measureGrid ? `'nonce-${nonce}'` : "'none'";
  const csp = `default-src 'none'; script-src ${scriptPolicy}; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; child-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'`;
  const consoleBridge = `<script nonce="${nonce}">
  const send = (type,args) => {
    const message = args.map(x => { try { return typeof x === 'string' ? x : JSON.stringify(x); } catch { return '[значение недоступно]'; } }).join(' ').slice(0,512);
    parent.postMessage({channel:'academy-preview',session:'${nonce}',type,message},'*');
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
    measureGrid === "layout" && !execute
      ? `<script nonce="${nonce}">${layoutProbe}</script>`
      : measureGrid === true && !execute
        ? `<script nonce="${nonce}">{
    const g=document.querySelector('.grid');
    const children=g ? Array.from(g.children).filter(el=>el.tagName==='ARTICLE') : [];
    const boxes=children.filter(el=>getComputedStyle(el).visibility==='visible').map(el=>el.getBoundingClientRect()).filter(box=>box.width>=20&&box.height>=16&&box.left>=0&&box.right<=innerWidth+1);
    parent.postMessage({token:'${nonce}',grid:!!g&&getComputedStyle(g).display==='grid',visible:boxes.length,rows:new Set(boxes.map(box=>Math.round(box.top))).size,width:innerWidth},'*');
  }</script>`
        : "";
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${escapeEnd(files["style.css"], "style")}</style>${execute ? consoleBridge : ""}</head><body>${template.innerHTML}${js}${probe}</body></html>`;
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
