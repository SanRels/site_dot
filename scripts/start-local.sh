#!/usr/bin/env bash
set -euo pipefail

root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd -- "$root"
usage() { printf '%s\n' 'Использование: ./scripts/start-local.sh [--open | --install-shortcut]' 'Для изменения порта: ACADEMY_PORT=3030 ./scripts/start-local.sh'; }
mode="${1:-}"
if (($# > 1)); then usage; exit 2; fi
case "$mode" in ""|--open|--install-shortcut) ;; --help|-h) usage; exit 0 ;; *) usage >&2; exit 2 ;; esac

if [[ "$mode" == --install-shortcut ]]; then
  desktop_root="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  desktop_target="$desktop_root/dev-academy-local.desktop"
  mkdir -p -m 700 -- "$desktop_root"
  node --input-type=module - "$root" "$desktop_target" <<'NODE'
import {writeFileSync} from "node:fs";
const [root, target] = process.argv.slice(2);
if (/[\r\n]/.test(root)) throw Error("Путь к проекту содержит недопустимый перевод строки.");
const quote = (s) => '"' + s.replaceAll("%", "%%").replace(/["`$\\]/g, c => "\\" + c) + '"';
const desktop = [
  "[Desktop Entry]", "Version=1.0", "Type=Application", "Name=Dev Academy",
  "Comment=Запуск локальной учебной студии",
  "Exec=" + quote(root + "/scripts/start-local.sh") + " --open",
  "Terminal=true", "Categories=Development;IDE;", ""
].join("\n");
try {
  writeFileSync(target, desktop, {flag:"wx",mode:0o644});
  process.stdout.write("Ярлык Dev Academy создан.\n");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  process.stdout.write("Ярлык уже существует; не перезаписываю.\n");
}
NODE
  exit
fi

for bin in node npm sha256sum flock curl; do
  command -v "$bin" >/dev/null || { printf 'Нужна команда: %s\n' "$bin" >&2; exit 1; }
done
node -e 'const [major,minor]=process.versions.node.split(".").map(Number); if(major<24||(major===24&&minor<14)){console.error("Нужен Node.js 24.14 или новее.");process.exit(1)}'
port="${ACADEMY_PORT:-3000}"
[[ "$port" =~ ^[0-9]{1,5}$ ]] && (( 10#$port >= 1024 && 10#$port <= 65535 )) ||
  { printf '%s\n' 'Укажите ACADEMY_PORT в диапазоне 1024–65535.' >&2; exit 2; }
port=$((10#$port))
umask 077
launcher_home="${XDG_STATE_HOME:-$HOME/.local/state}/dev-academy"
mkdir -p -- "$launcher_home"
checkout_key="$(printf '%s' "$root" | sha256sum | cut -d' ' -f1)"
exec 9>"$launcher_home/$checkout_key.lock"
if ! flock -n 9; then
  printf '%s\n' "Эта копия Dev Academy уже запускается или работает. Проверьте http://127.0.0.1:$port."
  exit 1
fi
url="http://127.0.0.1:$port"
if curl -sS -m 1 "$url/" >/dev/null 2>&1; then
  printf 'По адресу %s уже отвечает приложение; задайте другой ACADEMY_PORT.\n' "$url" >&2
  exit 1
fi

pkg_hash="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [[ ! -x node_modules/.bin/next || ! -f node_modules/.academy-lock || "$(<node_modules/.academy-lock)" != "$pkg_hash" ]]; then
  printf '%s\n' 'Устанавливаю зависимости из lock-файла. При первой установке нужен интернет.'
  npm ci --no-fund --no-audit
  printf '%s\n' "$pkg_hash" > node_modules/.academy-lock
fi
fingerprint="$({ find src public -type f -print0; printf '%s\0' package.json package-lock.json next.config.mjs tsconfig.json postcss.config.mjs; } | sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)"
if [[ ! -s .next/BUILD_ID || ! -f .next/.academy-source || "$(<.next/.academy-source)" != "$fingerprint" ]]; then
  printf '%s\n' 'Собираю эту версию Dev Academy. Базу и резервные копии не удаляю.'
  npm run build
  printf '%s\n' "$fingerprint" > .next/.academy-source
fi

if [[ "$mode" == --open ]] && command -v xdg-open >/dev/null; then
  (
    for _ in {1..100}; do
      if curl -fsS -m 1 "$url/api/state" >/dev/null 2>&1; then
        xdg-open "$url" >/dev/null 2>&1 || true
        break
      fi
      sleep .2
    done
  ) 9>&- &
fi
printf 'Dev Academy: %s\n' "$url"
exec ./node_modules/.bin/next start --hostname 127.0.0.1 --port "$port"
